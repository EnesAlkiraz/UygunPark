export const CONSENT_VERSIONS = {
  aydinlatma: '2026-12-1',
  kullanim: '2026-12-1',
} as const

export { AYDINLATMA_METNI, KULLANIM_METNI } from '@/lib/i18n/tr'

export const VERI_KULLANIM_NOTU =
  'Profilde ad, araç sınıfı ve kapı payı tutulur. Jeton ve konum sonraki adımlarda eklenir. Yerel demoda veriler bu tarayıcıda veya kendi Supabase projenizde durur.'

export const VEHICLE_LABELS = {
  binek: 'Binek',
  sedan: 'Sedan',
  suv: 'SUV',
  ticari: 'Ticari',
} as const

export const DOOR_CLEARANCE_LABELS = {
  dar: 'Dar (yaklaşık 50 cm)',
  normal: 'Normal (yaklaşık 70 cm, kapı rahat açılır) — varsayılan',
  genis: 'Geniş (yaklaşık 90 cm)',
} as const
