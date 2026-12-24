import { isDemoMode } from '@/features/auth/authService'
import { VEHICLE_CLASSES } from '@/constants/vehicleTypes'
import { SIGNED_URL_SECONDS } from '@/features/spots/constants'
import {
  cancelDemoSpot,
  listDemoSpotsByOwner,
  reportDemoSpot,
  shareDemoSpot,
  type ShareDraft,
  type SharedSpot,
} from '@/features/spots/mockSpots'

export type { SharedSpot }
import { shareFieldsSchema } from '@/features/spots/rules'
import { getSupabaseClient } from '@/lib/supabase'
import type { DbVehicleClass } from '@/types'
import { z } from 'zod'

export type OwnSpotStatus = 'open' | 'locked' | 'closed' | 'expired'

export type OwnSpotListItem = {
  id: string
  status: OwnSpotStatus
  vehicleClass: DbVehicleClass
}

const ownSpotRowSchema = z.object({
  id: z.uuid(),
  status: z.enum(['open', 'locked', 'closed', 'expired']),
  vehicle_class: z.enum(VEHICLE_CLASSES),
  expires_at: z.string(),
})

export function ownSpotStatusLabel(status: OwnSpotStatus): string {
  if (status === 'open') return 'açık'
  if (status === 'locked') return 'kilitli'
  if (status === 'expired') return 'süresi doldu'
  return 'tamamlandı'
}

function resolveOwnSpotStatus(status: OwnSpotStatus, expiresAt: string, nowMs: number): OwnSpotStatus {
  if (status === 'closed' || status === 'expired') return status
  const expiresMs = Date.parse(expiresAt)
  if (Number.isFinite(expiresMs) && expiresMs <= nowMs) return 'expired'
  return status
}

const rpcSchema = z.object({
  ok: z.literal(true),
  spot_id: z.uuid(),
})

function photoPath(userId: string, idempotencyKey: string): string {
  return `${userId}/${idempotencyKey}.jpg`
}

function throwRpcError(
  error: { message?: string; code?: string; details?: string; hint?: string },
  fallback: string,
): never {
  const wrapped = new Error(error.message || fallback) as Error & {
    code?: string
    details?: string
  }
  wrapped.code = error.code
  wrapped.details = [error.details, error.hint].filter(Boolean).join(' ')
  throw wrapped
}

async function shareRemoteSpot(input: ShareDraft): Promise<SharedSpot> {
  const parsed = shareFieldsSchema.safeParse(input)
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Formu kontrol et.')
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')

  const path = photoPath(input.userId, input.idempotencyKey)
  const uploaded = await supabase.storage.from('spot-photos').upload(path, input.blob, {
    contentType: 'image/jpeg',
    upsert: true,
  })
  if (uploaded.error) {
    if (/failed to fetch|network|load failed/i.test(uploaded.error.message ?? '')) {
      throwRpcError(uploaded.error, 'Fotoğraf yüklenemedi.')
    }
    throw new Error('Fotoğraf yüklenemedi.')
  }

  try {
    const { data, error } = await supabase.rpc('create_parking_spot', {
      p_idempotency_key: input.idempotencyKey,
      p_lat: input.lat,
      p_lng: input.lng,
      p_accuracy_m: input.accuracyM,
      p_fill_eta_minutes: input.fillEtaMinutes,
      p_vehicle_class: input.vehicleClass,
      p_length_band: input.lengthBand,
      p_photo_path: path,
    })
    if (error) throwRpcError(error, 'İlan kaydedilemedi.')
    const body = rpcSchema.safeParse(data)
    if (!body.success) throw new Error('İlan kaydedilemedi. Sunucu yanıtı geçersiz.')
    const signed = await supabase.storage.from('spot-photos').createSignedUrl(path, SIGNED_URL_SECONDS)
    const signedUntil = new Date(Date.now() + SIGNED_URL_SECONDS * 1000).toISOString()
    return {
      id: body.data.spot_id,
      ownerId: input.userId,
      status: 'open',
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      fillEtaMinutes: input.fillEtaMinutes,
      vehicleClass: input.vehicleClass,
      lengthBand: input.lengthBand,
      photoPath: path,
      signedUrl: signed.data?.signedUrl ?? '',
      signedUntil,
      tokensAwarded: 0,
      createdAt: new Date().toISOString(),
      idempotencyKey: input.idempotencyKey,
    }
  } catch (error) {
    await supabase.storage.from('spot-photos').remove([path])
    throw error
  }
}

export async function listOwnSpots(userId: string): Promise<OwnSpotListItem[]> {
  if (isDemoMode()) {
    return listDemoSpotsByOwner(userId).map((spot) => ({
      id: spot.id,
      status: spot.status,
      vehicleClass: spot.vehicleClass,
    }))
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')

  const owners = await supabase.from('spot_owners').select('spot_id').eq('owner_id', userId)
  if (owners.error) throw new Error('İlanların yüklenemedi.')
  const ids = (owners.data ?? [])
    .map((row) => (typeof row.spot_id === 'string' ? row.spot_id : null))
    .filter((id): id is string => Boolean(id))
  if (ids.length === 0) return []

  const spots = await supabase
    .from('parking_spots')
    .select('id, status, vehicle_class, expires_at, created_at')
    .in('id', ids)
    .order('created_at', { ascending: false })
    .limit(50)
  if (spots.error) throw new Error('İlanların yüklenemedi.')

  const nowMs = Date.now()
  const items: OwnSpotListItem[] = []
  for (const row of spots.data ?? []) {
    const parsed = ownSpotRowSchema.safeParse(row)
    if (!parsed.success) continue
    items.push({
      id: parsed.data.id,
      status: resolveOwnSpotStatus(parsed.data.status, parsed.data.expires_at, nowMs),
      vehicleClass: parsed.data.vehicle_class,
    })
  }
  return items
}

export async function shareSpot(input: ShareDraft): Promise<SharedSpot> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !isDemoMode()) {
    throw new Error('Çevrimdışı. Bağlantı gelince tekrar dene.')
  }
  return isDemoMode() ? shareDemoSpot(input) : shareRemoteSpot(input)
}

function ownedPhoto(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/`) && path.endsWith('.jpg') && !path.includes('..')
}

export async function cancelSpot(userId: string, spotId: string, path: string): Promise<void> {
  if (isDemoMode()) {
    await cancelDemoSpot(userId, spotId)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const idempotencyKey = crypto.randomUUID()
  const { data, error } = await supabase.rpc('cancel_parking_spot', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spotId,
  })
  if (error) throw new Error(error.message)
  if (!rpcSchema.safeParse(data).success) throw new Error('İlan iptal edilemedi.')
  if (ownedPhoto(userId, path)) await supabase.storage.from('spot-photos').remove([path])
}

const PHOTO_REPORTS_KEY = 'uygunpark.demo.photoReports'

export async function reportInvalidSpot(
  userId: string,
  spotId: string,
  extra?: { reason?: string; note?: string },
): Promise<void> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await reportDemoSpot(userId, spotId, idempotencyKey, 'invalid', extra)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const reason = extra?.reason?.trim() || null
  const note = extra?.note?.trim() || null
  if (note && note.length > 280) throw new Error('Bildirim notu çok uzun.')
  const { error } = await supabase.rpc('report_spot', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spotId,
    p_kind: 'invalid',
    p_reason: reason,
    p_note: note,
  })
  if (error) throw new Error(error.message)
}

export async function reportSpot(
  userId: string,
  spotId: string,
  extra?: { reason?: string; note?: string },
): Promise<void> {
  await reportInvalidSpot(userId, spotId, extra)
}

export function saveLocalPhotoReport(input: {
  userId: string
  reason: string
  note: string
}): void {
  if (typeof localStorage === 'undefined') return
  try {
    const raw = localStorage.getItem(PHOTO_REPORTS_KEY)
    const rows = raw ? (JSON.parse(raw) as unknown[]) : []
    const next = Array.isArray(rows) ? rows : []
    next.push({
      id: crypto.randomUUID(),
      userId: input.userId,
      reason: input.reason,
      note: input.note,
      createdAt: new Date().toISOString(),
    })
    localStorage.setItem(PHOTO_REPORTS_KEY, JSON.stringify(next))
  } catch {
    throw new Error('Bildirim kaydedilemedi.')
  }
}
