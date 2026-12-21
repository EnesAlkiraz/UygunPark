export const locale = 'tr-TR' as const

export const AYDINLATMA_METNI =
  'E-posta, görünen ad, araç sınıfı ve kapı açma payı tercihin park eşleştirmesi için kullanılır. Konum ve fotoğraf yalnızca sen işlem yapınca alınır.'

export const KULLANIM_METNI =
  'Hizmeti gerçek park paylaşımı için kullan. Sahte ilan, sahte konum ve başkasının hesabı yasaktır. 18 yaşından küçükler kayıt olamaz.'

export const TOPLULUK_KURALLARI = [
  'Yeri fiziksel olarak tutma veya para isteme yasaktır.',
  'Sahte ilan, sahte konum ve yasak park alanı paylaşımı yasaktır.',
  'Fotoğrafta kişi ve plaka olmamalıdır.',
] as const

export const NAV = {
  harita: 'Harita',
  paylas: 'Paylaş',
  jetonlar: 'Jetonlar',
  profil: 'Profil',
} as const

export const INTRO = {
  title: 'UygunPark nasıl çalışır?',
  how: [
    'Paylaşanlar ayrılacağı park yerini fotoğraf ve kısa bilgiyle ilan eder.',
    'Arayanlar haritadan uygun ilanı seçer ve «Yola çık» ile yola koyulur.',
    'Doğrulanmış varıştan sonra jeton yazılır; bakiye hareket defterinden hesaplanır.',
  ],
  rulesTitle: 'Topluluk kuralları',
  dismiss: 'Anladım, başla',
} as const

export const PERMISSIONS = {
  locationWhy:
    'Konum yalnızca bu işlem için alınır; arka planda izlenmez ve sunucuda sürekli saklanmaz.',
  locationDenied:
    'Konum izni verilmedi. Tarayıcı ayarlarından UygunPark için konuma izin ver veya haritada pini elle ayarla.',
  cameraWhy: 'Fotoğraf paylaşım için gerekir; EXIF ve GPS bilgisi temizlenir.',
  cameraDenied: 'Kamera veya galeri erişimi kapalıysa tarayıcı izinlerini kontrol et.',
} as const

export const TRIP = {
  heading: 'Yola çıkıyorsun',
  noGuarantee:
    'Park yeri garanti değildir; başkası dolmuş olabilir. Süre dolmadan var veya yolculuğu iptal et.',
} as const

function readSupportEmail(): string {
  const raw = import.meta.env.VITE_SUPPORT_EMAIL?.trim() ?? ''
  return raw.includes('@') ? raw : ''
}

export const SUPPORT = {
  title: 'Destek',
  hint: 'Uygulama içi form kayıt tutar; acil durumlarda e-posta da kullanılabilir.',
  email: readSupportEmail(),
} as const

export const LEGAL = {
  aydinlatma: 'KVKK aydınlatma metni',
  kosullar: 'Kullanım koşulları',
} as const

export const DURATION = {
  remaining: (minutes: number) => `Kalan süre: ${formatInteger(Math.ceil(minutes))} dakika`,
  fillEta: (minutes: number, label: string) => `Tahmini dolma: ${label} (${formatInteger(minutes)} dakika)`,
} as const

export const PWA = {
  updateReady: 'Yeni sürüm hazır.',
  updateAction: 'Güncelle',
  iosInstallTitle: 'iPhone’da ana ekrana ekle',
  iosInstallSteps:
    'Safari’de Paylaş (kare ve ok) simgesine dokun, ardından «Ana Ekrana Ekle»yi seç. Kurulum istemi otomatik gösterilmez.',
  iosInstallDismiss: 'Tamam',
  offlineTitle: 'Çevrimdışı',
  offlineBody:
    'Bağlantı yokken yalnızca uygulama kabuğu açılır; canlı ilanlar, harita karoları ve hesap verisi gösterilmez.',
  skipToContent: 'İçeriğe atla',
} as const

export const ASYNC = {
  loading: 'Yükleniyor…',
  offline: 'Çevrimdışısın. Bağlantı gelince sayfa yenilenebilir.',
  offlineShare: 'Çevrimdışı. Paylaşım bağlantı gelince gönderilir.',
  emptySpots: 'Bu alanda uygun açık ilan yok.',
  emptyLedger: 'Henüz jeton hareketi yok.',
  emptyCatalog: 'Aktif ödül yok veya stok tükendi.',
  emptyShare: 'Henüz paylaşılmış ilan yok.',
  errorGeneric: 'Bir şeyler ters gitti. Tekrar dene.',
} as const

export function formatInteger(value: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function formatTokenBalance(balance: number | null): string {
  if (balance === null) return '…'
  return `${formatInteger(balance)} jeton`
}