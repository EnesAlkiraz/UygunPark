import {
  VEHICLE_CLASSES,
  VEHICLE_CLASS_LABELS,
  type DbVehicleClass,
} from '@/constants/vehicleTypes'
import type { DbLengthBand } from '@/types'

export const DB_VEHICLE_CLASSES = VEHICLE_CLASSES
export { VEHICLE_CLASS_LABELS }
export type { DbVehicleClass }
export const LENGTH_BANDS = ['lt_4m', 'm_4_to_4_5', 'gt_4_5'] as const satisfies readonly DbLengthBand[]
export const FILL_ETAS = [5, 10, 15] as const

export type FillEta = (typeof FILL_ETAS)[number]

export const LENGTH_BAND_LABELS: Record<DbLengthBand, string> = {
  lt_4m: '4 m’den kısa',
  m_4_to_4_5: '4–4,5 m',
  gt_4_5: '4,5 m’den uzun',
}

export const FILL_ETA_LABELS: Record<FillEta, string> = {
  5: '5 dk',
  10: '10 dk',
  15: '15 dk',
}

export const PHOTO_MAX_INPUT_BYTES = 8_000_000
export const PHOTO_MAX_OUTPUT_BYTES = 1_500_000
export const PHOTO_MAX_EDGE = 1600
export const PHOTO_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'
export const PHOTO_HEIC_HINT =
  'iPhone’da fotoğraf formatı için Ayarlar → Kamera → Biçimler → En Uyumlu seçeneğini kullan.'
export const COOLDOWN_MS = 20_000
export const DAILY_LIMIT = 5
export const SIGNED_URL_SECONDS = 60
export const PIN_ACCURACY_M = 50
export const DEFAULT_PIN = { lat: 41.0082, lng: 28.9784 }
