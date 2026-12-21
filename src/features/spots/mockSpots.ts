import { assertDemoUserActive } from '@/features/admin/demoUserState'
import { DEFAULT_PIN, SIGNED_URL_SECONDS } from '@/features/spots/constants'
import { encodedPhotoIssue } from '@/features/spots/photo'
import { publishBlock, shareFieldsSchema } from '@/features/spots/rules'
import type { DbLengthBand, DbVehicleClass } from '@/types'
import type { FillEta } from '@/features/spots/constants'

export type SharedSpot = {
  id: string
  ownerId: string
  status: 'open' | 'locked' | 'closed'
  lat: number
  lng: number
  accuracyM: number
  fillEtaMinutes: FillEta
  vehicleClass: DbVehicleClass
  lengthBand: DbLengthBand
  photoPath: string
  signedUrl: string
  signedUntil: string
  tokensAwarded: 0
  createdAt: string
  idempotencyKey: string
}

export type ShareDraft = {
  userId: string
  idempotencyKey: string
  vehicleClass: DbVehicleClass
  lengthBand: DbLengthBand
  fillEtaMinutes: FillEta
  lat: number
  lng: number
  accuracyM: number
  width: number
  height: number
  blob: Blob
}

type ReportRow = {
  spotId: string
  reporterId: string
  idempotencyKey: string
  reason?: string
  note?: string
}

const SPOTS_KEY = 'uygunpark.demo.spots'
const REPORTS_KEY = 'uygunpark.demo.reports'

let hydrated = false
let spots: SharedSpot[] = []
let reports: ReportRow[] = []
let fault: 'insert' | null = null
const blobs = new Map<string, Blob>()
const inflight = new Set<string>()

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true
  const store = storage()
  if (!store) return
  try {
    const rawSpots = store.getItem(SPOTS_KEY)
    const rawReports = store.getItem(REPORTS_KEY)
    if (rawSpots) spots = JSON.parse(rawSpots) as SharedSpot[]
    if (rawReports) reports = JSON.parse(rawReports) as ReportRow[]
  } catch {
    spots = []
    reports = []
  }
}

function persist(): void {
  const store = storage()
  if (!store) return
  store.setItem(SPOTS_KEY, JSON.stringify(spots))
  store.setItem(REPORTS_KEY, JSON.stringify(reports))
}

function signDemoUrl(path: string, now: number): { signedUrl: string; signedUntil: string } {
  const signedUntil = new Date(now + SIGNED_URL_SECONDS * 1000).toISOString()
  return {
    signedUrl: `demo-signed://${encodeURIComponent(path)}?exp=${encodeURIComponent(signedUntil)}`,
    signedUntil,
  }
}

function photoPath(userId: string, idempotencyKey: string): string {
  return `${userId}/${idempotencyKey}.jpg`
}

export function resetDemoSpotsForTests(): void {
  spots = []
  reports = []
  blobs.clear()
  inflight.clear()
  fault = null
  hydrated = true
  storage()?.removeItem(SPOTS_KEY)
  storage()?.removeItem(REPORTS_KEY)
}

export function installShareFaultForTests(next: 'insert' | null): void {
  fault = next
}

export function demoPhotoCountForTests(): number {
  return blobs.size
}

export { demoRewardCountForTests } from '@/features/rewards/mockRewards'

export async function shareDemoSpot(input: ShareDraft, now = Date.now()): Promise<SharedSpot> {
  hydrate()
  assertDemoUserActive(input.userId)
  const parsed = shareFieldsSchema.safeParse(input)
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Formu kontrol et.')

  const replay = spots.find((spot) => spot.ownerId === input.userId && spot.idempotencyKey === input.idempotencyKey)
  if (replay) return { ...replay, ...signDemoUrl(replay.photoPath, now), tokensAwarded: 0 }

  const lock = `${input.userId}:${input.idempotencyKey}`
  if (inflight.has(lock)) throw new Error('Gönderim sürüyor.')
  inflight.add(lock)
  const path = photoPath(input.userId, input.idempotencyKey)
  let stored = false
  try {
    const block = publishBlock(
      now,
      spots.filter((spot) => spot.ownerId === input.userId).map((spot) => Date.parse(spot.createdAt)),
    )
    if (block) throw new Error(block)
    const imageIssue = encodedPhotoIssue({
      type: input.blob.type,
      size: input.blob.size,
      width: input.width,
      height: input.height,
    })
    if (imageIssue) throw new Error(imageIssue)

    blobs.set(path, input.blob)
    stored = true
    if (fault === 'insert') {
      fault = null
      throw new Error('kayıt başarısız')
    }

    const signed = signDemoUrl(path, now)
    const spot: SharedSpot = {
      id: crypto.randomUUID(),
      ownerId: input.userId,
      status: 'open',
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      fillEtaMinutes: input.fillEtaMinutes,
      vehicleClass: input.vehicleClass,
      lengthBand: input.lengthBand,
      photoPath: path,
      signedUrl: signed.signedUrl,
      signedUntil: signed.signedUntil,
      tokensAwarded: 0,
      createdAt: new Date(now).toISOString(),
      idempotencyKey: input.idempotencyKey,
    }
    spots = [...spots, spot]
    persist()
    return spot
  } catch (error) {
    if (stored) blobs.delete(path)
    throw error
  } finally {
    inflight.delete(lock)
  }
}

export async function cancelDemoSpot(userId: string, spotId: string): Promise<SharedSpot> {
  hydrate()
  const spot = spots.find((item) => item.id === spotId)
  if (!spot || spot.ownerId !== userId || spot.status !== 'open') {
    if (spot?.ownerId === userId && spot.status === 'closed') return spot
    throw new Error('İlan iptal edilemedi.')
  }
  const next: SharedSpot = { ...spot, status: 'closed' }
  spots = spots.map((item) => (item.id === spotId ? next : item))
  blobs.delete(spot.photoPath)
  persist()
  return next
}

export function listDemoSpotsForSearch(): SharedSpot[] {
  hydrate()
  return spots.filter((spot) => spot.status === 'open')
}

export function findDemoSpot(spotId: string): SharedSpot | undefined {
  hydrate()
  return spots.find((spot) => spot.id === spotId)
}

export function setDemoSpotStatus(
  spotId: string,
  status: SharedSpot['status'],
): void {
  hydrate()
  spots = spots.map((item) => (item.id === spotId ? { ...item, status } : item))
  persist()
}

const DEMO_PHOTO_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBxAQEA8QEA8QDw8QDw8PDw8PDw8QFREWFhURFxUYHSggGBolGxUVITEhJSkrLi4uFx8zODMtNygtLisBCgoKDg0OGxAQGy0lHyUtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLf/AABEIAAEAAQMBIgACEQEDEQH/xAAXAAADAQAAAAAAAAAAAAAAAAAEBQb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGwP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z'

const DEMO_SEED_IDS = ['demo-seed-car', 'demo-seed-suv', 'demo-seed-moto', 'demo-seed-commercial'] as const

function isDemoSeed(spot: SharedSpot): boolean {
  return (DEMO_SEED_IDS as readonly string[]).includes(spot.id)
}

function seedOffsets(): Array<{ id: (typeof DEMO_SEED_IDS)[number]; dLat: number; dLng: number }> {
  return [
    { id: 'demo-seed-car', dLat: 0.00035, dLng: 0.00025 },
    { id: 'demo-seed-suv', dLat: -0.0003, dLng: 0.0004 },
    { id: 'demo-seed-moto', dLat: 0.0002, dLng: -0.00035 },
    { id: 'demo-seed-commercial', dLat: -0.00025, dLng: -0.0002 },
  ]
}

export function relocateDemoSeedsNear(lat: number, lng: number): void {
  hydrate()
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
  const offsets = seedOffsets()
  spots = spots.map((spot) => {
    const offset = offsets.find((item) => item.id === spot.id)
    if (!offset) return spot
    return { ...spot, lat: lat + offset.dLat, lng: lng + offset.dLng }
  })
  persist()
}

export function refreshExpiredDemoSeeds(now = Date.now()): void {
  hydrate()
  let changed = false
  spots = spots.map((spot) => {
    if (!isDemoSeed(spot) || spot.status !== 'open') return spot
    const ageMin = (now - Date.parse(spot.createdAt)) / 60_000
    if (ageMin < spot.fillEtaMinutes - 1) return spot
    changed = true
    return { ...spot, createdAt: new Date(now - 90_000).toISOString() }
  })
  if (changed) persist()
}

export function listDemoSpotsByOwner(userId: string): SharedSpot[] {
  hydrate()
  return spots.filter((spot) => spot.ownerId === userId)
}

export function ensureDemoSearchSeed(now = Date.now()): void {
  hydrate()
  refreshExpiredDemoSeeds(now)
  const base = DEFAULT_PIN
  const samples: Array<{
    id: string
    ownerId: string
    lat: number
    lng: number
    vehicleClass: DbVehicleClass
    lengthBand: DbLengthBand
    fillEtaMinutes: FillEta
    ageMin: number
  }> = [
    {
      id: 'demo-seed-car',
      ownerId: 'demo-owner-car',
      lat: base.lat,
      lng: base.lng,
      vehicleClass: 'car',
      lengthBand: 'm_4_to_4_5',
      fillEtaMinutes: 15,
      ageMin: 2,
    },
    {
      id: 'demo-seed-suv',
      ownerId: 'demo-owner-suv',
      lat: base.lat,
      lng: base.lng,
      vehicleClass: 'suv',
      lengthBand: 'gt_4_5',
      fillEtaMinutes: 10,
      ageMin: 3,
    },
    {
      id: 'demo-seed-moto',
      ownerId: 'demo-owner-moto',
      lat: base.lat,
      lng: base.lng,
      vehicleClass: 'motorcycle',
      lengthBand: 'lt_4m',
      fillEtaMinutes: 5,
      ageMin: 4.5,
    },
    {
      id: 'demo-seed-commercial',
      ownerId: 'demo-owner-commercial',
      lat: base.lat,
      lng: base.lng,
      vehicleClass: 'commercial',
      lengthBand: 'gt_4_5',
      fillEtaMinutes: 15,
      ageMin: 1,
    },
  ]
  const offsets = seedOffsets()
  const existingIds = new Set(spots.map((spot) => spot.id))
  const missing = samples.filter((sample) => !existingIds.has(sample.id))
  if (missing.length === 0) return
  const next: SharedSpot[] = missing.map((sample) => {
    const offset = offsets.find((item) => item.id === sample.id)
    const createdAt = new Date(now - sample.ageMin * 60_000).toISOString()
    const path = `${sample.ownerId}/${sample.id}.jpg`
    const signed = signDemoUrl(path, now)
    return {
      id: sample.id,
      ownerId: sample.ownerId,
      status: 'open',
      lat: sample.lat + (offset?.dLat ?? 0),
      lng: sample.lng + (offset?.dLng ?? 0),
      accuracyM: 25,
      fillEtaMinutes: sample.fillEtaMinutes,
      vehicleClass: sample.vehicleClass,
      lengthBand: sample.lengthBand,
      photoPath: path,
      signedUrl: DEMO_PHOTO_DATA_URL,
      signedUntil: signed.signedUntil,
      tokensAwarded: 0,
      createdAt,
      idempotencyKey: sample.id,
    }
  })
  spots = [...spots, ...next]
  persist()
}

export async function reportDemoSpot(
  userId: string,
  spotId: string,
  idempotencyKey: string,
  kind: 'invalid' | 'gone' | 'still_there' = 'invalid',
  extra?: { reason?: string; note?: string },
): Promise<{ ok: true }> {
  hydrate()
  const spot = spots.find((item) => item.id === spotId)
  if (!spot) throw new Error('İlan bulunamadı.')
  const replay = reports.find((item) => item.reporterId === userId && item.idempotencyKey === idempotencyKey)
  if (replay) return { ok: true }
  if (!reports.some((item) => item.spotId === spotId && item.reporterId === userId)) {
    reports = [
      ...reports,
      { spotId, reporterId: userId, idempotencyKey, reason: extra?.reason, note: extra?.note },
    ]
  }
  if (kind === 'invalid') {
    const distinct = new Set(
      reports.filter((item) => item.spotId === spotId).map((item) => item.reporterId),
    )
    if (distinct.size >= 2 && (spot.status === 'open' || spot.status === 'locked')) {
      spots = spots.map((item) => (item.id === spotId ? { ...item, status: 'closed' } : item))
    }
  }
  persist()
  return { ok: true }
}

export function listDemoReportQueueRows(): {
  spotId: string
  ownerId: string
  status: string
  reportCount: number
}[] {
  hydrate()
  const bySpot = new Map<string, Set<string>>()
  for (const row of reports) {
    const set = bySpot.get(row.spotId) ?? new Set<string>()
    set.add(row.reporterId)
    bySpot.set(row.spotId, set)
  }
  const out: {
    spotId: string
    ownerId: string
    status: string
    reportCount: number
  }[] = []
  for (const [spotId, reporters] of bySpot) {
    const spot = spots.find((item) => item.id === spotId)
    if (!spot || spot.status === 'closed') continue
    out.push({
      spotId,
      ownerId: spot.ownerId,
      status: spot.status,
      reportCount: reporters.size,
    })
  }
  return out.sort((a, b) => b.reportCount - a.reportCount)
}

export function adminCloseDemoSpotById(spotId: string): void {
  hydrate()
  const spot = spots.find((item) => item.id === spotId)
  if (!spot || spot.status === 'closed') throw new Error('işlem reddedildi')
  spots = spots.map((item) => (item.id === spotId ? { ...item, status: 'closed' } : item))
  persist()
}
