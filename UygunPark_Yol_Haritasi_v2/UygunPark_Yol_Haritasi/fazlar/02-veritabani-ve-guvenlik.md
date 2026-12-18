# Faz 2 — Veritabanı ve güvenlik temeli

## TODO
- [x] Supabase migration düzenini kur; tüm şema değişikliklerini migration ile yönet.
- [x] Tabloları tasarla: `profiles`, `vehicles/preferences`, `parking_spots`, `spot_reports`, `reservations`, `token_ledger`, `rewards`, `reward_redemptions`.
- [x] Gerekli enum/check constraint'leri tanımla: araç sınıfı, uzunluk bandı, tahmini dolma süresi, ilan durumu, rezervasyon durumu, hareket türü.
- [x] UUID primary key, foreign key, `created_at`, `updated_at` ve gerekli indeksleri ekle.
- [x] Koordinat ve tarih alanları için geçerli aralık/format kontrolleri ekle.
- [x] Kullanıcıların yalnızca kendi profilini ve izin verilen kendi kayıtlarını görüp değiştirmesini sağlayan RLS politikalarını yaz.
- [x] İlanların herkese açık okunmasında yalnızca gerekli alanları aç; özel kullanıcı verisini ayır.
- [x] Storage bucket'larını private/public ihtiyaçlarına göre ayır; yükleme ve okuma politikalarını yaz.
- [x] `SECURITY DEFINER` RPC'lerde sabit `search_path`, minimum EXECUTE yetkisi ve `auth.uid()` kontrolü uygula.
- [x] Token ledger kayıtlarını istemci güncellemesine/ silmesine kapat; append-only tasarla.
- [x] Tehdit modeli oluştur: yetki yükseltme, sahte konum, spam ilan, dosya saldırısı, çift ödül, yarış koşulu.
- [x] RLS için hem izin verilen hem reddedilmesi gereken senaryolara test yaz.

## Eklenen maddeler
- [x] Her tablo migration'ında açık `GRANT` yaz; yeni tablolar Data API'ye kendiliğinden açılmayabilir.
- [x] Tablolar: `user_roles`, `audit_log`, `consents` (onaylanan metin sürümü ve zamanı).
- [x] Konum sorguları için PostGIS `geography` ve GiST indeksi.
- [x] RPC hız sınırlarını veritabanında uygula.
- [x] RLS ve RPC testlerini `supabase/tests` altında otomatikleştir (`npm run db:test`).

## Kabul kriterleri
- [x] Anonim veya başka kullanıcı hesabı ile özel veriye erişilemiyor.
- [x] İstemci doğrudan token/ödül yazamıyor.
- [x] Migration sıfırdan uygulanabiliyor.
