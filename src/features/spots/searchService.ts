import { isDemoMode } from '@/features/auth/authService'
import { SIGNED_URL_SECONDS } from '@/features/spots/constants'
import {
  ensureDemoSearchSeed,
  findDemoSpot,
  listDemoSpotsForSearch,
  relocateDemoSeedsNear,
  type SharedSpot,
} from '@/features/spots/mockSpots'
import {
  isValidSpotCoord,
  rankSpots,
  SEARCH_LIMIT,
  type MapBounds,
  type RankedSpot,
  type RawSpotRow,
} from '@/features/spots/searchLogic'
import { VEHICLE_CLASSES } from '@/constants/vehicleTypes'
import { getSupabaseClient } from '@/lib/supabase'
import type { DbVehicleClass } from '@/types'
import { z } from 'zod'

export type SearchQuery = {
  vehicleClass: DbVehicleClass
  bounds: MapBounds
  centerLat: number
  centerLng: number
  radiusM: number
  limit?: number
  offset?: number
}

export type SearchResult = {
  serverNowMs: number
  items: RankedSpot[]
  total: number
}

const remoteRowSchema = z.object({
  id: z.uuid(),
  lat: z.number(),
  lng: z.number(),
  fill_eta_minutes: z.union([z.literal(5), z.literal(10), z.literal(15)]),
  vehicle_class: z.enum(VEHICLE_CLASSES),
  length_band: z.enum(['lt_4m', 'm_4_to_4_5', 'gt_4_5']),
  accuracy_m: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  owner_id: z.uuid(),
  photo_path: z.string().nullable(),
})

const remotePayloadSchema = z.object({
  server_now: z.string(),
  spots: z.array(remoteRowSchema),
})

function toRawRow(spot: SharedSpot): RawSpotRow | null {
  if (spot.status !== 'open') return null
  if (!isValidSpotCoord(spot.lat, spot.lng, spot.accuracyM)) return null
  return {
    id: spot.id,
    lat: spot.lat,
    lng: spot.lng,
    vehicleClass: spot.vehicleClass,
    lengthBand: spot.lengthBand,
    fillEtaMinutes: spot.fillEtaMinutes,
    createdAt: spot.createdAt,
    updatedAt: spot.createdAt,
    photoUrl: spot.signedUrl,
    photoPath: spot.photoPath,
    ownerId: spot.ownerId,
  }
}

export function prepareDemoSearchAround(lat: number, lng: number): void {
  if (!isDemoMode()) return
  ensureDemoSearchSeed()
  relocateDemoSeedsNear(lat, lng)
}

const DETAIL_CACHE_KEY = 'uygunpark.spotDetailCache'
const DETAIL_SIGNED_URL_SECONDS = 3600

export function parseSpotGeography(value: unknown): { lat: number; lng: number } | null {
  if (value && typeof value === 'object') {
    const geo = value as { type?: unknown; coordinates?: unknown; lat?: unknown; lng?: unknown }
    if (geo.type === 'Point' && Array.isArray(geo.coordinates) && geo.coordinates.length >= 2) {
      const lng = Number(geo.coordinates[0])
      const lat = Number(geo.coordinates[1])
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
    }
    const lat = Number(geo.lat)
    const lng = Number(geo.lng)
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
  }
  if (typeof value !== 'string') return null
  const wkt = value.match(/POINT\s*\(\s*([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)\s*\)/i)
  if (wkt) {
    const lng = Number(wkt[1])
    const lat = Number(wkt[2])
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng }
  }
  const hex = value.startsWith('\\x') ? value.slice(2) : value
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length < 42) return null
  try {
    const bytes = new Uint8Array(hex.length / 2)
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16)
    }
    const view = new DataView(bytes.buffer)
    const little = bytes[0] === 1
    const type = view.getUint32(1, little)
    const hasSrid = (type & 0x20000000) !== 0
    const geomType = type & 0xff
    if (geomType !== 1) return null
    let offset = 5
    if (hasSrid) offset += 4
    if (bytes.length < offset + 16) return null
    const lng = view.getFloat64(offset, little)
    const lat = view.getFloat64(offset + 8, little)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    return { lat, lng }
  } catch {
    return null
  }
}

async function signedPhotoUrl(photoPath: string, expiresIn: number): Promise<string> {
  const supabase = getSupabaseClient()
  if (!supabase || !photoPath) return ''
  const signed = await supabase.storage.from('spot-photos').createSignedUrl(photoPath, expiresIn)
  return signed.data?.signedUrl ?? ''
}

async function toDetailRow(row: z.infer<typeof remoteRowSchema>): Promise<RawSpotRow | null> {
  if (!isValidSpotCoord(row.lat, row.lng, row.accuracy_m)) return null
  const photoUrl = row.photo_path ? await signedPhotoUrl(row.photo_path, DETAIL_SIGNED_URL_SECONDS) : ''
  return {
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    vehicleClass: row.vehicle_class,
    lengthBand: row.length_band,
    fillEtaMinutes: row.fill_eta_minutes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photoUrl,
    photoPath: row.photo_path ?? '',
    ownerId: row.owner_id,
  }
}

async function fetchRemoteSpotDetail(spotId: string): Promise<RawSpotRow | null> {
  const supabase = getSupabaseClient()
  if (!supabase) return null
  const parsedId = z.uuid().safeParse(spotId)
  if (!parsedId.success) return null

  const rpc = await supabase.rpc('get_parking_spot_detail', { p_spot_id: parsedId.data })
  if (!rpc.error && rpc.data) {
    const parsed = remoteRowSchema.safeParse(rpc.data)
    if (parsed.success) return toDetailRow(parsed.data)
  }

  const spot = await supabase
    .from('parking_spots')
    .select(
      'id, geog, fill_eta_minutes, vehicle_class, length_band, accuracy_m, created_at, updated_at, status, expires_at',
    )
    .eq('id', parsedId.data)
    .maybeSingle()
  if (spot.error || !spot.data) return null
  const coords = parseSpotGeography(spot.data.geog)
  if (!coords) return null
  const owner = await supabase
    .from('spot_owners')
    .select('owner_id, photo_path')
    .eq('spot_id', parsedId.data)
    .maybeSingle()
  const fill = spot.data.fill_eta_minutes
  if (fill !== 5 && fill !== 10 && fill !== 15) return null
  const vehicle = spot.data.vehicle_class
  if (vehicle !== 'motorcycle' && vehicle !== 'car' && vehicle !== 'suv' && vehicle !== 'commercial') {
    return null
  }
  const lengthBand = spot.data.length_band
  if (lengthBand !== 'lt_4m' && lengthBand !== 'm_4_to_4_5' && lengthBand !== 'gt_4_5') return null
  return toDetailRow({
    id: parsedId.data,
    lat: coords.lat,
    lng: coords.lng,
    fill_eta_minutes: fill,
    vehicle_class: vehicle,
    length_band: lengthBand,
    accuracy_m: Number(spot.data.accuracy_m),
    created_at: String(spot.data.created_at),
    updated_at: String(spot.data.updated_at),
    owner_id: owner.data?.owner_id ?? parsedId.data,
    photo_path: owner.data?.photo_path ?? null,
  })
}

export function cacheSpotDetails(rows: RawSpotRow[]): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    const prevRaw = sessionStorage.getItem(DETAIL_CACHE_KEY)
    const prev = prevRaw ? (JSON.parse(prevRaw) as Record<string, RawSpotRow>) : {}
    const next = { ...prev }
    for (const row of rows) next[row.id] = row
    sessionStorage.setItem(DETAIL_CACHE_KEY, JSON.stringify(next))
  } catch {
    /* önbellek isteğe bağlı */
  }
}

function readCachedSpot(spotId: string): RawSpotRow | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(DETAIL_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, RawSpotRow>
    return parsed[spotId] ?? null
  } catch {
    return null
  }
}

export async function fetchSpotDetail(spotId: string): Promise<RawSpotRow | null> {
  if (isDemoMode()) {
    ensureDemoSearchSeed()
    const spot = findDemoSpot(spotId)
    if (!spot || spot.status === 'closed') return null
    return toRawRow({ ...spot, status: 'open' }) ?? readCachedSpot(spotId)
  }
  const remote = await fetchRemoteSpotDetail(spotId)
  if (remote) {
    cacheSpotDetails([remote])
    return remote
  }
  const cached = readCachedSpot(spotId)
  if (!cached) return null
  if (!cached.photoPath) return cached
  const photoUrl = await signedPhotoUrl(cached.photoPath, DETAIL_SIGNED_URL_SECONDS)
  return { ...cached, photoUrl: photoUrl || cached.photoUrl }
}

function demoSearch(query: SearchQuery): SearchResult {
  ensureDemoSearchSeed()
  const serverNowMs = Date.now()
  const rows = listDemoSpotsForSearch()
    .filter((spot) => spot.vehicleClass === query.vehicleClass)
    .map(toRawRow)
    .filter((spot): spot is RawSpotRow => spot !== null)
  const limit = query.limit ?? SEARCH_LIMIT
  const offset = query.offset ?? 0
  const ranked = rankSpots(rows, {
    bounds: query.bounds,
    centerLat: query.centerLat,
    centerLng: query.centerLng,
    radiusM: query.radiusM,
    serverNowMs,
    limit,
    offset,
  })
  return { serverNowMs, ...ranked }
}

export const SPOTS_CHANGED_EVENT = 'uygunpark:spots-changed'
export const LAST_SHARED_VEHICLE_KEY = 'uygunpark.lastSharedVehicleClass'

export function notifySpotsChanged(vehicleClass?: DbVehicleClass): void {
  if (typeof window === 'undefined') return
  if (vehicleClass && typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(LAST_SHARED_VEHICLE_KEY, vehicleClass)
  }
  window.dispatchEvent(new Event(SPOTS_CHANGED_EVENT))
}

export function readLastSharedVehicleClass(): DbVehicleClass | null {
  if (typeof sessionStorage === 'undefined') return null
  const raw = sessionStorage.getItem(LAST_SHARED_VEHICLE_KEY)
  if (raw === 'motorcycle' || raw === 'car' || raw === 'suv' || raw === 'commercial') return raw
  return null
}

async function remoteSearch(query: SearchQuery): Promise<SearchResult> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { data, error } = await supabase.rpc('search_open_parking_spots', {
    p_vehicle_class: query.vehicleClass,
    p_south: query.bounds.south,
    p_west: query.bounds.west,
    p_north: query.bounds.north,
    p_east: query.bounds.east,
    p_center_lat: query.centerLat,
    p_center_lng: query.centerLng,
    p_radius_m: query.radiusM,
    p_limit: 50,
    p_offset: 0,
  })
  if (error) throw new Error('Arama başarısız.')
  const parsed = remotePayloadSchema.safeParse(data)
  if (!parsed.success) throw new Error('Arama yanıtı geçersiz.')
  const serverNowMs = Date.parse(parsed.data.server_now)
  const safeServerNow = Number.isFinite(serverNowMs) ? serverNowMs : Date.now()

  const rows: RawSpotRow[] = []
  for (const row of parsed.data.spots) {
    if (!isValidSpotCoord(row.lat, row.lng, row.accuracy_m)) continue
    let photoUrl = ''
    if (row.photo_path) {
      const signed = await supabase.storage
        .from('spot-photos')
        .createSignedUrl(row.photo_path, SIGNED_URL_SECONDS)
      photoUrl = signed.data?.signedUrl ?? ''
    }
    rows.push({
      id: row.id,
      lat: row.lat,
      lng: row.lng,
      vehicleClass: row.vehicle_class,
      lengthBand: row.length_band,
      fillEtaMinutes: row.fill_eta_minutes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      photoUrl,
      photoPath: row.photo_path ?? '',
      ownerId: row.owner_id,
    })
  }

  const ranked = rankSpots(rows, {
    bounds: query.bounds,
    centerLat: query.centerLat,
    centerLng: query.centerLng,
    radiusM: query.radiusM,
    serverNowMs: safeServerNow,
    limit: query.limit ?? SEARCH_LIMIT,
    offset: query.offset ?? 0,
  })
  return { serverNowMs: safeServerNow, ...ranked }
}

export async function searchSpots(query: SearchQuery, signal?: AbortSignal): Promise<SearchResult> {
  if (signal?.aborted) throw new DOMException('İptal', 'AbortError')
  const result = isDemoMode() ? demoSearch(query) : await remoteSearch(query)
  if (signal?.aborted) throw new DOMException('İptal', 'AbortError')
  cacheSpotDetails(result.items)
  return result
}