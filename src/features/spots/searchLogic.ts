import type { FillEta } from '@/features/spots/constants'
import type { DbLengthBand, DbVehicleClass } from '@/types'

export type MapBounds = {
  south: number
  west: number
  north: number
  east: number
}

export type RawSpotRow = {
  id: string
  lat: number
  lng: number
  vehicleClass: DbVehicleClass
  lengthBand: DbLengthBand
  fillEtaMinutes: FillEta
  createdAt: string
  updatedAt: string
  photoUrl: string
  photoPath: string
  ownerId: string
}

export type RankedSpot = RawSpotRow & {
  distanceM: number
  remainingMinutes: number
}

export const SEARCH_LIMIT = 20
export const MAX_RADIUS_M = 8_000
export const DEFAULT_RADIUS_M = 4_000
export const POLL_MS = 30_000

const EARTH_RADIUS_M = 6_371_000

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function isValidSpotCoord(lat: number, lng: number, accuracyM: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false
  return Number.isFinite(accuracyM) && accuracyM >= 0 && accuracyM <= 50
}

export function remainingFillMinutes(
  fillEtaMinutes: FillEta,
  createdAtIso: string,
  serverNowMs: number,
): number {
  const created = Date.parse(createdAtIso)
  if (!Number.isFinite(created)) return 0
  const elapsedMin = (serverNowMs - created) / 60_000
  const left = fillEtaMinutes - elapsedMin
  return Math.max(0, left)
}

export function pinColorForRemaining(minutes: number): string {
  if (minutes > 10) return '#10B981'
  if (minutes >= 5) return '#F59E0B'
  return '#F97316'
}

function inBounds(lat: number, lng: number, bounds: MapBounds): boolean {
  return lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east
}

export function rankSpots(
  rows: RawSpotRow[],
  input: {
    bounds: MapBounds
    centerLat: number
    centerLng: number
    radiusM: number
    serverNowMs: number
    limit: number
    offset: number
  },
): { items: RankedSpot[]; total: number } {
  const filtered = rows
    .filter((row) => inBounds(row.lat, row.lng, input.bounds))
    .map((row) => {
      const distanceM = haversineMeters(input.centerLat, input.centerLng, row.lat, row.lng)
      const remainingMinutes = remainingFillMinutes(row.fillEtaMinutes, row.createdAt, input.serverNowMs)
      return { ...row, distanceM, remainingMinutes }
    })
    .filter((row) => row.distanceM <= input.radiusM && row.remainingMinutes > 0)

  const primary: RankedSpot[] = []
  const tail: RankedSpot[] = []
  for (const row of filtered) {
    if (row.remainingMinutes < 5) tail.push(row)
    else primary.push(row)
  }
  const byDistance = (a: RankedSpot, b: RankedSpot) => a.distanceM - b.distanceM
  primary.sort(byDistance)
  tail.sort(byDistance)
  const ordered = [...primary, ...tail]
  const total = ordered.length
  const items = ordered.slice(input.offset, input.offset + input.limit)
  return { items, total }
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function formatAgeMinutes(createdAtIso: string, serverNowMs: number): string {
  const created = Date.parse(createdAtIso)
  if (!Number.isFinite(created)) return '—'
  const minutes = Math.max(0, Math.floor((serverNowMs - created) / 60_000))
  if (minutes < 1) return 'Az önce'
  if (minutes < 60) return `${minutes} dk önce`
  return `${Math.floor(minutes / 60)} sa önce`
}