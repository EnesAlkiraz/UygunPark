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
  if (latest > 0 && now - latest < COOLDOWN_MS) return 'Kısa süre bekleyin.'
  return null
}

export const shareFieldsSchema = z.object({
  vehicleClass: z.enum(DB_VEHICLE_CLASSES, { error: 'Araç sınıfı seçin.' }),
  lengthBand: z.enum(LENGTH_BANDS, { error: 'Uzunluk bandı seçin.' }),
  fillEtaMinutes: z.union([z.literal(5), z.literal(10), z.literal(15)], { error: 'Süre seçin.' }),
  lat: z.number().min(-90, 'Enlem geçersiz.').max(90, 'Enlem geçersiz.'),
  lng: z.number().min(-180, 'Boylam geçersiz.').max(180, 'Boylam geçersiz.'),
  accuracyM: z.number().min(0).max(50),
  idempotencyKey: z.uuid('Gönderim anahtarı geçersiz.'),
  width: z.number().int().min(1).max(PHOTO_MAX_EDGE),
  height: z.number().int().min(1).max(PHOTO_MAX_EDGE),
  userId: z.uuid('Oturum gerekli.'),
})

export function shareMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : ''
  const known =
    raw.startsWith('Foto') ||
    raw.startsWith('Günlük') ||
    raw.startsWith('Kısa') ||
    raw.startsWith('Gönderim') ||
    raw.startsWith('Konum') ||
    raw.startsWith('Enlem') ||
    raw.startsWith('Boylam') ||
    raw.startsWith('Yalnızca') ||
    raw.startsWith('Dosya') ||
    raw.startsWith('Sıkıştır') ||
    raw.startsWith('Çözünür') ||
    raw.startsWith('Görsel') ||
    raw.startsWith('HEIC') ||
    raw.startsWith('Çevrimdışı') ||
    raw.startsWith('İlan') ||
    raw.startsWith('Araç') ||
    raw.startsWith('Uzunluk') ||
    raw.startsWith('Süre') ||
    raw.startsWith('kayıt')
  if (known) return raw
  return toUserMessage(error)
}
