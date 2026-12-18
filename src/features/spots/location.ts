import { PIN_ACCURACY_M } from '@/features/spots/constants'

export type ShareFix = {
  lat: number
  lng: number
  accuracyM: number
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

export function requestShareFix(): Promise<ShareFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Konum kullanılamıyor.'))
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
      () => reject(new Error('Konum izni reddedildi.')),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10_000 },
    )
  })
}
