import { z } from 'zod'
import { COOLDOWN_MS, DAILY_LIMIT, DB_VEHICLE_CLASSES, FILL_ETAS, LENGTH_BANDS, PHOTO_MAX_EDGE } from '@/features/spots/constants'
import { toUserMessage } from '@/lib/userMessage'

const DAY_MS = 86_400_000

export function photoStepUnlocked(input: {
  vehicleClass: string
  lengthBand: string
  fillEtaMinutes: number | null
}): boolean {
  return (
    DB_VEHICLE_CLASSES.some((item) => item === input.vehicleClass) &&
    LENGTH_BANDS.some((item) => item === input.lengthBand) &&
    FILL_ETAS.some((item) => item === input.fillEtaMinutes)
  )
}

export function publishBlock(now: number, createdAt: number[]): string | null {
  const dayAgo = now - DAY_MS
  if (createdAt.filter((stamp) => stamp > dayAgo).length >= DAILY_LIMIT) {
    return 'Günlük ilan sınırına ulaşıldı.'
  }
  const latest = createdAt.reduce((max, stamp) => Math.max(max, stamp), 0)
  if (latest > 0 && now - latest < COOLDOWN_MS) return 'Kısa süre bekle.'
  return null
}

export const shareFieldsSchema = z.object({
  vehicleClass: z.enum(DB_VEHICLE_CLASSES, { error: 'Araç sınıfı seç.' }),
  lengthBand: z.enum(LENGTH_BANDS, { error: 'Uzunluk bandı seç.' }),
  fillEtaMinutes: z.union([z.literal(5), z.literal(10), z.literal(15)], { error: 'Süre seç.' }),
  lat: z.number().min(-90, 'Enlem geçersiz.').max(90, 'Enlem geçersiz.'),
  lng: z.number().min(-180, 'Boylam geçersiz.').max(180, 'Boylam geçersiz.'),
  accuracyM: z.number().min(0).max(50),
  idempotencyKey: z.uuid('Gönderim anahtarı geçersiz.'),
  width: z.number().int().min(1).max(PHOTO_MAX_EDGE),
  height: z.number().int().min(1).max(PHOTO_MAX_EDGE),
  userId: z.uuid('Oturum gerekli.'),
})

function shareErrorText(error: unknown): string {
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown }
    const parts = [record.code, record.message, record.details, record.hint].filter(
      (part): part is string => typeof part === 'string' && part.trim().length > 0,
    )
    if (parts.length > 0) return parts.join(' ')
  }
  return error instanceof Error ? error.message : ''
}

export function shareMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  const raw = shareErrorText(error)
  const known =
    message.startsWith('Foto') ||
    message.startsWith('Günlük') ||
    message.startsWith('Kısa') ||
    message.startsWith('Gönderim') ||
    message.startsWith('Konum') ||
    message.startsWith('Enlem') ||
    message.startsWith('Boylam') ||
    message.startsWith('Yalnızca') ||
    message.startsWith('Dosya') ||
    message.startsWith('Sıkıştır') ||
    message.startsWith('Çözünür') ||
    message.startsWith('Görsel') ||
    message.startsWith('HEIC') ||
    message.startsWith('iPhone') ||
    message.startsWith('Çevrimdışı') ||
    message.startsWith('İlan') ||
    message.startsWith('Araç') ||
    message.startsWith('Uzunluk') ||
    message.startsWith('Süre') ||
    message.startsWith('kayıt')
  if (known) return message
  if (
    error instanceof TypeError ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_network|offline/i.test(
      raw,
    )
  ) {
    return 'İlan paylaşılamadı. Ağ bağlantısını kontrol et.'
  }
  if (
    /invalid input value for enum(?:\s+\w+\.|\s+)vehicle_class|22P02.*vehicle_class|vehicle_class.*(?:commercial|ticari)/i.test(
      raw,
    )
  ) {
    return 'Araç sınıfı sunucuda geçersiz. Ticari araç için veritabanı güncellemesi gerekli.'
  }
  if (/istek sınırı|53400/i.test(raw)) {
    return 'Günlük ilan sınırına ulaşıldı veya çok sık denedin. Biraz bekle.'
  }
  if (/işlem reddedildi|42501|23514|check_violation|doğrulama/i.test(raw)) {
    return 'İlan kaydedilemedi. Konum, fotoğraf, araç sınıfı veya hesap durumunu kontrol et.'
  }
  if (/oturum gerekli|jwt|not authenticated|401/i.test(raw)) return 'Oturum gerekli. Yeniden giriş yap.'
  if (/Supabase yapılandırılmadı/i.test(raw)) return 'Sunucu yapılandırması eksik. Daha sonra dene.'
  if (/PGRST202|could not find the function|schema cache/i.test(raw)) {
    return 'İlan servisi sunucuda bulunamadı. Daha sonra dene.'
  }
  if (raw.trim()) return toUserMessage(error instanceof Error ? error : new Error(raw))
  return toUserMessage(error)
}
