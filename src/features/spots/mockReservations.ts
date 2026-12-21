import { assertDemoUserActive } from '@/features/admin/demoUserState'
import { awardDemoArrivalRewards } from '@/features/rewards/mockRewards'
import {
  arrivalAccuracyIssue,
  arrivalAccuracyLimitM,
  arrivalDistanceIssue,
} from '@/features/spots/arrivalRules'
import { findDemoSpot, setDemoSpotStatus } from '@/features/spots/mockSpots'

const LOCK_MS = 10 * 60_000
const RESERVATIONS_KEY = 'uygunpark.demo.reservations'
const IDEM_KEY = 'uygunpark.demo.reservationIdem'

export type DemoReservation = {
  id: string
  userId: string
  spotId: string
  lat: number
  lng: number
  status: 'active' | 'arrived' | 'cancelled' | 'expired'
  expiresAt: string
  createdAt: string
  idempotencyKey: string
}

type IdemRow = { action: string; key: string; response: unknown }

let hydrated = false
let reservations: DemoReservation[] = []
let idem: IdemRow[] = []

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
    const rawRes = store.getItem(RESERVATIONS_KEY)
    const rawIdem = store.getItem(IDEM_KEY)
    if (rawRes) reservations = JSON.parse(rawRes) as DemoReservation[]
    if (rawIdem) idem = JSON.parse(rawIdem) as IdemRow[]
  } catch {
    reservations = []
    idem = []
  }
}

function persist(): void {
  const store = storage()
  if (!store) return
  store.setItem(RESERVATIONS_KEY, JSON.stringify(reservations))
  store.setItem(IDEM_KEY, JSON.stringify(idem))
}

function replay(action: string, key: string): DemoReservation | null {
  const hit = idem.find((row) => row.action === action && row.key === key)
  return (hit?.response as DemoReservation | undefined) ?? null
}

function remember(action: string, key: string, response: DemoReservation): void {
  if (!idem.some((row) => row.action === action && row.key === key)) {
    idem = [...idem, { action, key, response }]
  }
}

export function resetDemoReservationsForTests(): void {
  reservations = []
  idem = []
  hydrated = true
  storage()?.removeItem(RESERVATIONS_KEY)
  storage()?.removeItem(IDEM_KEY)
}

function sweepDue(now: number): void {
  reservations = reservations.map((row) => {
    if (row.status === 'active' && Date.parse(row.expiresAt) <= now) {
      setDemoSpotStatus(row.spotId, 'open')
      return { ...row, status: 'expired' }
    }
    return row
  })
}

function activeForUser(userId: string, now: number): DemoReservation | null {
  sweepDue(now)
  return (
    reservations.find(
      (row) => row.userId === userId && row.status === 'active' && Date.parse(row.expiresAt) > now,
    ) ?? null
  )
}

export function getDemoActiveReservation(userId: string, now = Date.now()): DemoReservation | null {
  hydrate()
  return activeForUser(userId, now)
}

export async function startDemoDeparture(
  userId: string,
  spotId: string,
  idempotencyKey: string,
  now = Date.now(),
): Promise<DemoReservation> {
  hydrate()
  assertDemoUserActive(userId)
  const cached = replay('start_departure', idempotencyKey)
  if (cached) return cached

  sweepDue(now)
  const spot = findDemoSpot(spotId)
  if (!spot || spot.status === 'closed') throw new Error('İlan kilitlenemedi.')
  if (spot.status === 'locked') {
    throw new Error('İlan başka bir kullanıcıya kilitli.')
  }
  if (spot.status !== 'open') throw new Error('İlan kilitlenemedi.')
  if (spot.ownerId === userId) throw new Error('Kendi ilanını kilitleyemezsin.')

  if (activeForUser(userId, now)) throw new Error('Zaten aktif bir yolculuğun var.')

  if (
    reservations.some(
      (row) =>
        row.spotId === spotId &&
        row.status === 'active' &&
        Date.parse(row.expiresAt) > now,
    )
  ) {
    throw new Error('İlan başka bir kullanıcıya kilitli.')
  }

  const expiresAt = new Date(now + LOCK_MS).toISOString()
  const row: DemoReservation = {
    id: crypto.randomUUID(),
    userId,
    spotId,
    lat: spot.lat,
    lng: spot.lng,
    status: 'active',
    expiresAt,
    createdAt: new Date(now).toISOString(),
    idempotencyKey,
  }
  reservations = [...reservations, row]
  setDemoSpotStatus(spotId, 'locked')
  remember('start_departure', idempotencyKey, row)
  persist()
  return row
}

export async function cancelDemoReservation(
  userId: string,
  reservationId: string,
  idempotencyKey: string,
  now = Date.now(),
): Promise<void> {
  hydrate()
  sweepDue(now)
  const row = reservations.find((item) => item.id === reservationId && item.userId === userId)
  if (!row) throw new Error('Rezervasyon bulunamadı.')
  if (row.status === 'cancelled') return
  if (row.status !== 'active' || Date.parse(row.expiresAt) <= now) {
    throw new Error('Kilit süresi dolmuş veya geçersiz.')
  }
  reservations = reservations.map((item) =>
    item.id === reservationId ? { ...item, status: 'cancelled' } : item,
  )
  setDemoSpotStatus(row.spotId, 'open')
  persist()
  remember('cancel_reservation', idempotencyKey, row)
}

export async function markDemoSpotGone(
  userId: string,
  reservationId: string,
  idempotencyKey: string,
  now = Date.now(),
): Promise<void> {
  hydrate()
  sweepDue(now)
  const row = reservations.find((item) => item.id === reservationId && item.userId === userId)
  if (!row || row.status !== 'active' || Date.parse(row.expiresAt) <= now) {
    throw new Error('Geçerli kilit yok.')
  }
  reservations = reservations.map((item) =>
    item.id === reservationId ? { ...item, status: 'cancelled' } : item,
  )
  setDemoSpotStatus(row.spotId, 'closed')
  persist()
  remember('mark_spot_gone', idempotencyKey, row)
}

export async function confirmDemoArrival(
  userId: string,
  reservationId: string,
  idempotencyKey: string,
  input: { lat: number; lng: number; accuracyM: number; bypass: boolean },
  now = Date.now(),
): Promise<number> {
  hydrate()
  sweepDue(now)
  const row = reservations.find((item) => item.id === reservationId && item.userId === userId)
  if (!row) throw new Error('Rezervasyon bulunamadı.')
  if (row.status === 'arrived') return 0
  if (row.status !== 'active' || Date.parse(row.expiresAt) <= now) {
    throw new Error('Kilit süresi dolmuş.')
  }
  if (!input.bypass) {
    const accuracyIssue = arrivalAccuracyIssue(input.accuracyM, arrivalAccuracyLimitM(true))
    if (accuracyIssue) throw new Error(accuracyIssue)
    const distanceIssue = arrivalDistanceIssue(input.lat, input.lng, row.lat, row.lng, false)
    if (distanceIssue) throw new Error(distanceIssue)
  }
  const tokensAwarded = awardDemoArrivalRewards(userId, row.spotId, reservationId, now)
  reservations = reservations.map((item) =>
    item.id === reservationId ? { ...item, status: 'arrived' } : item,
  )
  setDemoSpotStatus(row.spotId, 'closed')
  persist()
  remember('confirm_arrival', idempotencyKey, row)
  return tokensAwarded
}

export async function confirmDemoPark(
  userId: string,
  spotId: string,
  idempotencyKey: string,
  input: { lat: number; lng: number; accuracyM: number; photoBytes: number },
  now = Date.now(),
): Promise<{ reservationId: string; tokensAwarded: number }> {
  hydrate()
  assertDemoUserActive(userId)
  const cached = replay('confirm_park', idempotencyKey)
  if (cached) return { reservationId: cached.id, tokensAwarded: 1 }

  sweepDue(now)
  const spot = findDemoSpot(spotId)
  if (!spot || spot.status === 'closed') throw new Error('İlan kapanmış veya bulunamadı.')
  if (spot.ownerId === userId) throw new Error('Kendi ilanına park edemezsin.')
  if (input.photoBytes <= 0) throw new Error('Fotoğraf gerekli.')

  const accuracyIssue = arrivalAccuracyIssue(input.accuracyM, arrivalAccuracyLimitM(true))
  if (accuracyIssue) throw new Error(accuracyIssue)
  const distanceIssue = arrivalDistanceIssue(input.lat, input.lng, spot.lat, spot.lng, false)
  if (distanceIssue) throw new Error(distanceIssue)

  const active = activeForUser(userId, now)
  if (active && active.spotId !== spotId) throw new Error('Zaten aktif bir yolculuğun var.')

  if (spot.status === 'locked') {
    const lock = reservations.find(
      (row) =>
        row.spotId === spotId && row.status === 'active' && Date.parse(row.expiresAt) > now,
    )
    if (!lock || lock.userId !== userId) throw new Error('İlan başka bir kullanıcıya kilitli.')
  } else if (spot.status !== 'open') {
    throw new Error('İlan kapanmış veya bulunamadı.')
  }

  const reservationId = active?.spotId === spotId ? active.id : crypto.randomUUID()
  const tokensAwarded = awardDemoArrivalRewards(userId, spotId, reservationId, now)

  if (!active || active.spotId !== spotId) {
    const row: DemoReservation = {
      id: reservationId,
      userId,
      spotId,
      lat: spot.lat,
      lng: spot.lng,
      status: 'arrived',
      expiresAt: new Date(now + LOCK_MS).toISOString(),
      createdAt: new Date(now).toISOString(),
      idempotencyKey,
    }
    reservations = [...reservations, row]
  } else {
    reservations = reservations.map((item) =>
      item.id === reservationId ? { ...item, status: 'arrived' } : item,
    )
  }

  setDemoSpotStatus(spotId, 'closed')
  const saved = reservations.find((item) => item.id === reservationId)
  if (!saved) throw new Error('Varış kaydedilemedi.')
  persist()
  remember('confirm_park', idempotencyKey, saved)
  return { reservationId, tokensAwarded }
}