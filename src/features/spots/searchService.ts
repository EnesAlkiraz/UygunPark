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
  vehicle_class: z.enum(['motorcycle', 'car', 'suv']),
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
    if (!spot || spot.status === 'closed') return readCachedSpot(spotId)
    return toRawRow({ ...spot, status: 'open' }) ?? readCachedSpot(spotId)
  }
  return readCachedSpot(spotId)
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
  if (error) throw new Error(error.message)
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