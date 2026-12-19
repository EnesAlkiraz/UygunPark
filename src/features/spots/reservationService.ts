import { isDemoMode } from '@/features/auth/authService'
import {
  arrivalAccuracyIssue,
  arrivalAccuracyLimitM,
  arrivalDistanceIssue,
  demoArrivalBypassAllowed,
} from '@/features/spots/arrivalRules'
import {
  cancelDemoReservation,
  confirmDemoArrival,
  confirmDemoPark,
  getDemoActiveReservation,
  markDemoSpotGone,
  startDemoDeparture,
  type DemoReservation,
} from '@/features/spots/mockReservations'
import { requestShareFix } from '@/features/spots/location'
import { PARK_EARN } from '@/features/rewards/tokenRules'
import { notifyTokenBalanceChanged } from '@/lib/tokenBalanceSync'
import { getSupabaseClient } from '@/lib/supabase'
import { z } from 'zod'

export type ActiveReservation = {
  id: string
  spotId: string
  expiresAt: string
  lat: number
  lng: number
}

const TRIP_CACHE_KEY = 'uygunpark.activeTrip'

const startSchema = z.object({
  ok: z.literal(true),
  reservation_id: z.uuid(),
  expires_at: z.string().optional(),
})

const parkSchema = z.object({
  ok: z.literal(true),
  tokens_awarded: z.number().int().nonnegative(),
})

const reservationRowSchema = z.object({
  id: z.uuid(),
  spot_id: z.uuid(),
  expires_at: z.string(),
  status: z.enum(['active', 'arrived', 'cancelled', 'expired']),
})

type TripCache = ActiveReservation

function readTripCache(): TripCache | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(TRIP_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as TripCache
    if (!parsed.id || !parsed.spotId || !parsed.expiresAt) return null
    return parsed
  } catch {
    return null
  }
}

function writeTripCache(trip: TripCache | null): void {
  if (typeof sessionStorage === 'undefined') return
  if (!trip) {
    sessionStorage.removeItem(TRIP_CACHE_KEY)
    return
  }
  sessionStorage.setItem(TRIP_CACHE_KEY, JSON.stringify(trip))
}

function toActive(row: DemoReservation): ActiveReservation {
  return {
    id: row.id,
    spotId: row.spotId,
    expiresAt: row.expiresAt,
    lat: row.lat,
    lng: row.lng,
  }
}

export async function fetchActiveReservation(userId: string): Promise<ActiveReservation | null> {
  if (isDemoMode()) {
    const row = getDemoActiveReservation(userId)
    return row ? toActive(row) : null
  }
  const supabase = getSupabaseClient()
  if (!supabase) return readTripCache()
  const { data, error } = await supabase
    .from('reservations')
    .select('id, spot_id, expires_at, status')
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()
  if (error || !data) {
    writeTripCache(null)
    return null
  }
  const parsed = reservationRowSchema.safeParse(data)
  if (!parsed.success || Date.parse(parsed.data.expires_at) <= Date.now()) {
    writeTripCache(null)
    return null
  }
  const cached = readTripCache()
  if (cached?.id === parsed.data.id) {
    return { ...cached, expiresAt: parsed.data.expires_at }
  }
  return {
    id: parsed.data.id,
    spotId: parsed.data.spot_id,
    expiresAt: parsed.data.expires_at,
    lat: cached?.lat ?? 0,
    lng: cached?.lng ?? 0,
  }
}

export async function startDeparture(
  userId: string,
  spot: { id: string; lat: number; lng: number },
): Promise<ActiveReservation> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    const row = await startDemoDeparture(userId, spot.id, idempotencyKey)
    const active = toActive(row)
    writeTripCache(active)
    return active
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { data, error } = await supabase.rpc('start_departure', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spot.id,
  })
  if (error) throw new Error('Kilit alınamadı.')
  const body = startSchema.safeParse(data)
  if (!body.success) throw new Error('Kilit alınamadı.')
  const active: ActiveReservation = {
    id: body.data.reservation_id,
    spotId: spot.id,
    expiresAt: body.data.expires_at ?? new Date(Date.now() + 10 * 60_000).toISOString(),
    lat: spot.lat,
    lng: spot.lng,
  }
  writeTripCache(active)
  return active
}

export async function cancelReservation(userId: string, reservationId: string): Promise<void> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await cancelDemoReservation(userId, reservationId, idempotencyKey)
    writeTripCache(null)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { error } = await supabase.rpc('cancel_reservation', {
    p_idempotency_key: idempotencyKey,
    p_reservation_id: reservationId,
  })
  if (error) throw new Error('İptal edilemedi.')
  writeTripCache(null)
}

export async function markSpotGone(userId: string, reservationId: string): Promise<void> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await markDemoSpotGone(userId, reservationId, idempotencyKey)
    writeTripCache(null)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { error } = await supabase.rpc('mark_spot_gone', {
    p_idempotency_key: idempotencyKey,
    p_reservation_id: reservationId,
  })
  if (error) throw new Error('İlan kapatılamadı.')
  writeTripCache(null)
}

export async function confirmArrival(
  userId: string,
  reservation: ActiveReservation,
  options?: { bypass?: boolean },
): Promise<void> {
  const bypass = Boolean(options?.bypass && demoArrivalBypassAllowed())
  let lat = reservation.lat
  let lng = reservation.lng
  let accuracyM = reservation.lat !== 0 ? 25 : 50

  if (!bypass) {
    const fix = await requestShareFix()
    lat = fix.lat
    lng = fix.lng
    accuracyM = fix.accuracyM
    const accuracyIssue = arrivalAccuracyIssue(accuracyM, arrivalAccuracyLimitM(isDemoMode()))
    if (accuracyIssue) throw new Error(accuracyIssue)
    const distanceIssue = arrivalDistanceIssue(lat, lng, reservation.lat, reservation.lng, false)
    if (distanceIssue) throw new Error(distanceIssue)
  }

  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await confirmDemoArrival(userId, reservation.id, idempotencyKey, {
      lat,
      lng,
      accuracyM,
      bypass,
    })
    writeTripCache(null)
    notifyTokenBalanceChanged()
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { error } = await supabase.rpc('confirm_arrival', {
    p_idempotency_key: idempotencyKey,
    p_reservation_id: reservation.id,
    p_lat: lat,
    p_lng: lng,
    p_accuracy_m: accuracyM,
  })
  if (error) throw new Error('Varış kaydedilemedi.')
  writeTripCache(null)
  notifyTokenBalanceChanged()
}

export type ParkSpotTarget = {
  id: string
  lat: number
  lng: number
  ownerId: string
}

export async function confirmPark(
  userId: string,
  spot: ParkSpotTarget,
  input: { lat: number; lng: number; accuracyM: number; photo: Blob },
): Promise<{ tokensAwarded: number }> {
  if (spot.ownerId === userId) throw new Error('Kendi ilanınıza park edemezsiniz.')
  if (input.photo.size <= 0) throw new Error('Fotoğraf gerekli.')

  const accuracyIssue = arrivalAccuracyIssue(input.accuracyM, arrivalAccuracyLimitM(isDemoMode()))
  if (accuracyIssue) throw new Error(accuracyIssue)
  const distanceIssue = arrivalDistanceIssue(input.lat, input.lng, spot.lat, spot.lng, false)
  if (distanceIssue) throw new Error(distanceIssue)

  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    const result = await confirmDemoPark(userId, spot.id, idempotencyKey, {
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      photoBytes: input.photo.size,
    })
    writeTripCache(null)
    notifyTokenBalanceChanged()
    return { tokensAwarded: result.tokensAwarded }
  }

  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const path = `${userId}/park-${idempotencyKey}.jpg`
  const uploaded = await supabase.storage.from('spot-photos').upload(path, input.photo, {
    contentType: 'image/jpeg',
    upsert: true,
  })
  if (uploaded.error) throw new Error('Fotoğraf yüklenemedi.')

  const { data, error } = await supabase.rpc('confirm_park', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spot.id,
    p_lat: input.lat,
    p_lng: input.lng,
    p_accuracy_m: input.accuracyM,
    p_photo_path: path,
  })
  if (error) {
    await supabase.storage.from('spot-photos').remove([path])
    throw new Error('Varış kaydedilemedi.')
  }
  const body = parkSchema.safeParse(data)
  writeTripCache(null)
  notifyTokenBalanceChanged()
  return { tokensAwarded: body.success ? body.data.tokens_awarded : PARK_EARN }
}

export function lockRemainingMs(expiresAt: string, now = Date.now()): number {
  return Math.max(0, Date.parse(expiresAt) - now)
}