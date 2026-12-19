import { isDemoMode } from '@/features/auth/authService'
import { SIGNED_URL_SECONDS } from '@/features/spots/constants'
import {
  cancelDemoSpot,
  reportDemoSpot,
  shareDemoSpot,
  type ShareDraft,
  type SharedSpot,
} from '@/features/spots/mockSpots'

export type { SharedSpot }
import { shareFieldsSchema } from '@/features/spots/rules'
import { getSupabaseClient } from '@/lib/supabase'
import { z } from 'zod'

const rpcSchema = z.object({
  ok: z.literal(true),
  spot_id: z.uuid(),
})

function photoPath(userId: string, idempotencyKey: string): string {
  return `${userId}/${idempotencyKey}.jpg`
}

async function shareRemoteSpot(input: ShareDraft): Promise<SharedSpot> {
  const parsed = shareFieldsSchema.safeParse(input)
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Formu kontrol edin.')
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')

  const path = photoPath(input.userId, input.idempotencyKey)
  const uploaded = await supabase.storage.from('spot-photos').upload(path, input.blob, {
    contentType: 'image/jpeg',
    upsert: true,
  })
  if (uploaded.error) throw new Error('Fotoğraf yüklenemedi.')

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
    if (error) throw new Error(error.message)
    const body = rpcSchema.safeParse(data)
    if (!body.success) throw new Error('işlem reddedildi')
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

export async function shareSpot(input: ShareDraft): Promise<SharedSpot> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false && !isDemoMode()) {
    throw new Error('Çevrimdışı. Bağlantı gelince tekrar deneyin.')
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
  const { error } = await supabase.rpc('report_spot', {
    p_idempotency_key: idempotencyKey,
    p_spot_id: spotId,
    p_kind: 'invalid',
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
