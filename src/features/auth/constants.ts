export const CONSENT_VERSIONS = {
  aydinlatma: '2026-12-1',
  kullanim: '2026-12-1',
} as const

export const AYDINLATMA_METNI =
  'E-posta, görünen ad, araç sınıfı ve kapı açma payı tercihin park eşleştirmesi için kullanılır. Konum ve fotoğraf yalnızca sen işlem yapınca alınır.'

export const KULLANIM_METNI =
  'Hizmeti gerçek park paylaşımı için kullan. Sahte ilan, sahte konum ve başkasının hesabı yasaktır. 18 yaşından küçükler kayıt olamaz.'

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
