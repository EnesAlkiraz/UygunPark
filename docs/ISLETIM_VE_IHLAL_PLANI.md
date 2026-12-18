# İşletim ve ihlal planı (yerel/demo)

Bu belge yıl sonu demo içindir; canlı işletim adımları uygulanmaz, taslak olarak tutulur.

## Üretim dışı (N/A — yerel/demo)

Kapalı beta, hata/sorgu/maliyet/kota uyarıları, canlı yedekten geri yükleme denemesi, aylık bağımlılık ve Supabase Advisors kontrolü, olay müdahale tatbikatı: **N/A — yerel/demo**.

## Anahtar sızıntısı

1. Etkiyi sınırla: sızıntı kaynağını kapat (commit geri al, log/API anahtarını iptal et).
2. Supabase Dashboard → Settings → API: **publishable** ve **secret** anahtarları yenile; eski anahtarları revoke et.
3. Yerel `.env` / CI gizlilerini güncelle; repoda yalnızca publishable kalır (`sb_publishable_...`). Secret istemciye ve `VITE_` ile taşınmaz.
4. Oturumları gözden geçir: şüpheli kullanıcılar için şifre sıfırlama / oturum sonlandırma (üretimde).
5. Olayı `audit_log` ve erişim kayıtlarıyla not et; kök neden kaydı (demo: `docs/` notu yeterli).

## Veri ihlali bildirimi (taslak)

1. **Tespit ve sınıflandırma** (≤24 sa): kişisel veri mi, ölçek, etkilenen sistemler.
2. **İç eskalasyon**: sorumlu + teknik; veriyi dondur, anahtar yenileme (yukarı).
3. **KVKK / kullanıcı** (gerçek üretimde): yasal süre içinde Kurul ve ilgililere bildirim; kullanıcıya net kanal ve özet.
4. **Düzeltici**: RLS/RPC gözden geçirme, politika sıkılaştırma, `npm audit` / migration incelemesi.
5. **Kapanış raporu**: zaman çizelgesi, önlemler (demo: bu dosyaya kısa ek not).

## Yedekten geri yükleme (taslak, canlı deneme N/A)

| Adım | Hedef süre (üretim taslağı) |
|------|-----------------------------|
| Olay tespiti ve yedek noktası seçimi | 0–30 dk |
| Supabase yedek / PITR ile geri yükleme veya yeni proje + dump import | 30–120 dk |
| Uygulama ortam değişkenleri ve DNS doğrulama | +30 dk |
| RLS smoke + kritik RPC (`db:test` eşdeğeri) | +30 dk |

Demo: yerel `supabase db reset` veya migration’lar; üretim yedek provizyonu **N/A — yerel/demo**.

## Saklama ve silme (mevcut `supabase/` yapısı)

| Veri | Kural | Temizlik |
|------|--------|----------|
| **İlan (park yeri)** | `expires_at` en fazla oluşturmadan 30 dk sonra; arama yalnız süresi dolmamış açık ilanları gösterir | `public.sweep_due()` süresi dolan rezervasyon/ilanları `expired` yapar; kilitli ilanı aktif rezervasyon yoksa `open`’a alır. Zamanlanmış çağrı: `public.expire_due_spots()` (`service_role`; `20261218120000_init.sql`). |
| **Rezervasyon** | `expires_at` en fazla 10 dk | Aynı `sweep_due()` ile `active` → `expired`. |
| **Konum (`geog`)** | İlan satırında; süre dolunca `expired` — haritada listelenmez | Fiziksel satır silme üretimde ayrı arşiv/purge job’u ile (demo: durum + TTL yeterli). |
| **Fotoğraf** | Bucket `spot-photos`, yol `{user_id}/{idempotency_key}.jpg`; sahip silme politikası | Hesap silme akışı storage silmeyi dener (`ProfilePage` / auth servisi). Süresi dolan ilan fotoğrafı için üretimde orphan temizliği (cron + storage listesi) önerilir — **demo: manuel/yerel**. |
| **Hesap** | Kullanıcı «SIL» onayı | Profil/araç anonimleşir; `auth.users` cascade ile ilişkili kayıtlar migration `on delete cascade` kurallarına bağlıdır. |
| **Idempotency / hız sayacı** | RPC pencereleri (ör. 3600 sn) | Üretimde periyodik purge job’u eklenir; şema `idempotency_keys`, `rpc_hits` — demo: küçük hacim. |

Periyodik çalıştırma (üretim taslağı): Supabase **pg_cron** veya Edge Function ile `expire_due_spots()` (ör. her 1–5 dk). Demo ortamında manuel SQL veya yerel cron yeterlidir.

## İlgili dosyalar

- `supabase/migrations/20261218120000_init.sql` — `sweep_due`, `expire_due_spots`, TTL kısıtları, storage politikaları
- `docs/TEHDIT_MODELI.md` — güvenlik özetleri