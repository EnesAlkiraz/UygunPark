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
import { parseSpotGeography } from '@/features/spots/searchService'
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

const activeReservationSchema = reservationRowSchema.extend({
  lat: z.number(),
  lng: z.number(),
})

const arrivalSchema = z.object({
  ok: z.literal(true),
  tokens_awarded: z.number().int().nonnegative().optional(),
})

export const DAILY_CAP_NOTICE =
  'Varış kaydedildi. Günlük jeton tavanı dolduğu için jeton verilmedi.'

function rpcText(error: { message?: string; code?: string; details?: string; hint?: string }): string {
  return [error.code, error.message, error.details, error.hint].filter(Boolean).join(' ')
}

export function departureLockMessage(error: unknown): string {
  const raw =
    error && typeof error === 'object' && 'message' in error
      ? rpcText(error as { message?: string; code?: string; details?: string; hint?: string })
      : error instanceof Error
        ? error.message
        : ''
  if (/spot_locked|başka bir (kullanıcıya|sürücü)|kilitli/i.test(raw)) {
    return 'Bu yer az önce başka bir sürücü tarafından kilitlendi'
  }
  if (/spot_expired|süresi doldu|kapanmış/i.test(raw)) {
    return 'İlanın süresi doldu'
  }
  if (/spot_own|kendi ilan/i.test(raw)) {
    return 'Kendi ilanını kilitleyemezsin'
  }
  if (/spot_busy|aktif bir yolculuk/i.test(raw)) {
    return 'Zaten aktif bir yolculuğun var.'
  }
  if (error instanceof Error && error.message && !/pgrst|sql|jwt|42501/i.test(error.message)) {
    return error.message
  }
  return 'Kilit alınamadı.'
}

function validTripCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && !(Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001)
}

async function fetchSpotCoord(spotId: string): Promise<{ lat: number; lng: number } | null> {
  const supabase = getSupabaseClient()
  if (!supabase) return null
  const spot = await supabase.from('parking_spots').select('geog').eq('id', spotId).maybeSingle()
  if (spot.error || !spot.data) return null
  return parseSpotGeography(spot.data.geog)
}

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

  const rpc = await supabase.rpc('get_active_reservation')
  const rpcParsed = activeReservationSchema.safeParse(rpc.data)
  if (!rpc.error && rpcParsed.success && Date.parse(rpcParsed.data.expires_at) > Date.now()) {
    if (!validTripCoord(rpcParsed.data.lat, rpcParsed.data.lng)) {
      writeTripCache(null)
      return null
    }
    const active: ActiveReservation = {
      id: rpcParsed.data.id,
      spotId: rpcParsed.data.spot_id,
      expiresAt: rpcParsed.data.expires_at,
      lat: rpcParsed.data.lat,
      lng: rpcParsed.data.lng,
    }
    writeTripCache(active)
    return active
  }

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
  const remoteCoord = await fetchSpotCoord(parsed.data.spot_id)
  const cached = readTripCache()
  const lat = remoteCoord?.lat ?? (cached?.id === parsed.data.id ? cached.lat : Number.NaN)
  const lng = remoteCoord?.lng ?? (cached?.id === parsed.data.id ? cached.lng : Number.NaN)
  if (!validTripCoord(lat, lng)) {
    writeTripCache(null)
    return null
  }
  const active: ActiveReservation = {
    id: parsed.data.id,
    spotId: parsed.data.spot_id,
    expiresAt: parsed.data.expires_at,
    lat,
    lng,
  }
  writeTripCache(active)
  return active
}

export async function startDeparture(
  userId: string,
  spot: { id: string; lat: number; lng: number },
): Promise<ActiveReservation> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    try {
      const row = await startDemoDeparture(userId, spot.id, idempotencyKey)
      const active = toActive(row)
      writeTripCache(active)
      return active
    } catch (error) {
      throw new Error(departureLockMessage(error), { cause: error })
    }
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { data, error } = await supabase.rpc('start_departure', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spot.id,
  })
  if (error) throw new Error(departureLockMessage(error))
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
): Promise<{ tokensAwarded: number }> {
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
    const tokensAwarded = await confirmDemoArrival(userId, reservation.id, idempotencyKey, {
      lat,
      lng,
      accuracyM,
      bypass,
    })
    writeTripCache(null)
    notifyTokenBalanceChanged()
    return { tokensAwarded }
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { data, error } = await supabase.rpc('confirm_arrival', {
    p_idempotency_key: idempotencyKey,
    p_reservation_id: reservation.id,
    p_lat: lat,
    p_lng: lng,
    p_accuracy_m: accuracyM,
  })
  if (error) throw new Error('Varış kaydedilemedi.')
  const body = arrivalSchema.safeParse(data)
  writeTripCache(null)
  notifyTokenBalanceChanged()
  return { tokensAwarded: body.success ? (body.data.tokens_awarded ?? 1) : 1 }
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
  if (spot.ownerId === userId) throw new Error('Kendi ilanına park edemezsin.')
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
  return { tokensAwarded: body.success ? body.data.tokens_awarded : 0 }
}

export function lockRemainingMs(expiresAt: string, now = Date.now()): number {
  return Math.max(0, Date.parse(expiresAt) - now)
}