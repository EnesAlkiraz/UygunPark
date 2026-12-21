import { PIN_ACCURACY_M } from '@/features/spots/constants'

export type ShareFix = {
  lat: number
  lng: number
  accuracyM: number
}

export type LocationFixSource = 'gps' | 'lastKnown'

export type LocationFix = ShareFix & {
  source: LocationFixSource
}

export type LocationFailureCode = 'denied' | 'unavailable' | 'timeout' | 'unsupported'

const LAST_FIX_KEY = 'lastKnownLocation'
const LEGACY_LAST_FIX_KEY = 'uygunpark.lastFix'

export class LocationError extends Error {
  readonly code: LocationFailureCode

  constructor(code: LocationFailureCode, message: string) {
    super(message)
    this.name = 'LocationError'
    this.code = code
  }
}

export function clampLat(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(90, Math.max(-90, value))
}

export function clampLng(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(180, Math.max(-180, value))
}

export function resolveAccuracy(source: 'gps' | 'pin', accuracyM: number): number {
  if (source === 'gps' && accuracyM >= 0 && accuracyM <= PIN_ACCURACY_M) return accuracyM
  return PIN_ACCURACY_M
}

export function tileImageUrl(template: string, lat: number, lng: number): string | null {
  if (!template.includes('{z}') || !template.includes('{x}') || !template.includes('{y}')) return null
  const zoom = 16
  const size = 2 ** zoom
  const safeLat = Math.min(85, Math.max(-85, lat))
  const x = Math.floor(((lng + 180) / 360) * size)
  const rad = (safeLat * Math.PI) / 180
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size)
  return template.replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y))
}

export function formatCoord(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

export function locationUserMessage(error: unknown): string {
  if (error instanceof LocationError) {
    if (error.code === 'denied') {
      return 'Konum izni verilmedi. Tarayıcı ayarlarından UygunPark için konuma izin ver veya haritada pini elle ayarla.'
    }
    if (error.code === 'timeout') {
      return 'Konum zaman aşımına uğradı. Açık alanda tekrar dene veya pini elle ayarla.'
    }
    if (error.code === 'unsupported') {
      return 'Bu tarayıcı konum paylaşımını desteklemiyor. Haritada pini elle ayarla.'
    }
    return 'Konum alınamadı. GPS’i açıp tekrar dene veya pini elle ayarla.'
  }
  if (error instanceof Error && error.message.startsWith('Konum')) return error.message
  return 'Konum alınamadı. Tekrar dene veya pini elle ayarla.'
}

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

export function readLastKnownFix(): ShareFix | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(LAST_FIX_KEY) ?? store.getItem(LEGACY_LAST_FIX_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ShareFix>
    if (
      typeof parsed.lat !== 'number' ||
      typeof parsed.lng !== 'number' ||
      typeof parsed.accuracyM !== 'number'
    ) {
      return null
    }
    if (!Number.isFinite(parsed.lat) || !Number.isFinite(parsed.lng)) return null
    if (parsed.lat < -90 || parsed.lat > 90 || parsed.lng < -180 || parsed.lng > 180) return null
    return {
      lat: parsed.lat,
      lng: parsed.lng,
      accuracyM: Number.isFinite(parsed.accuracyM) ? parsed.accuracyM : PIN_ACCURACY_M,
    }
  } catch {
    return null
  }
}

export function saveLastKnownFix(fix: ShareFix): void {
  const store = storage()
  if (!store) return
  const payload = JSON.stringify({
    lat: fix.lat,
    lng: fix.lng,
    accuracyM: fix.accuracyM,
  })
  store.setItem(LAST_FIX_KEY, payload)
  store.setItem(LEGACY_LAST_FIX_KEY, payload)
}

function geoErrorCode(error: GeolocationPositionError | undefined): LocationFailureCode {
  if (!error) return 'unavailable'
  if (error.code === error.PERMISSION_DENIED) return 'denied'
  if (error.code === error.TIMEOUT) return 'timeout'
  return 'unavailable'
}

function readBrowserFix(options: PositionOptions): Promise<ShareFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new LocationError('unsupported', locationUserMessage(new LocationError('unsupported', ''))))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyM: position.coords.accuracy,
        })
      },
      (error) => {
        const code = geoErrorCode(error)
        reject(new LocationError(code, locationUserMessage(new LocationError(code, ''))))
      },
      options,
    )
  })
}

/** Canlı GPS; varış doğrulaması gibi sıkı ölçümler için. Son bilinen konuma düşmez. */
export function requestShareFix(): Promise<ShareFix> {
  return readBrowserFix({ enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 }).then((fix) => {
    saveLastKnownFix(fix)
    return fix
  })
}

async function readLiveFix(): Promise<ShareFix> {
  try {
    return await readBrowserFix({ enableHighAccuracy: true, maximumAge: 5_000, timeout: 10_000 })
  } catch (error) {
    if (error instanceof LocationError && error.code === 'denied') throw error
    return readBrowserFix({ enableHighAccuracy: false, maximumAge: 30_000, timeout: 8_000 })
  }
}

/** Arayüz için: canlı GPS, olmazsa son bilinen konum. */
export async function requestUiFix(): Promise<LocationFix> {
  try {
    const live = await readLiveFix()
    saveLastKnownFix(live)
    return { ...live, source: 'gps' }
  } catch (error) {
    const last = readLastKnownFix()
    if (last) return { ...last, source: 'lastKnown' }
    throw error
  }
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 6_000)
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse')
    url.searchParams.set('format', 'jsonv2')
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lng))
    url.searchParams.set('zoom', '18')
    url.searchParams.set('addressdetails', '0')
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'Accept-Language': 'tr' },
    })
    if (!response.ok) return null
    const body = (await response.json()) as { display_name?: unknown }
    return typeof body.display_name === 'string' && body.display_name.trim()
      ? body.display_name.trim()
      : null
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}
