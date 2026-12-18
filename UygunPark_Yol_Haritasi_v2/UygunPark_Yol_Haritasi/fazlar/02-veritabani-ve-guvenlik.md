# Faz 2 — Veritabanı ve güvenlik temeli

## TODO
- [ ] Supabase migration düzenini kur; tüm şema değişikliklerini migration ile yönet.
- [ ] Tabloları tasarla: `profiles`, `vehicles/preferences`, `parking_spots`, `spot_reports`, `reservations`, `token_ledger`, `rewards`, `reward_redemptions`.
- [ ] Gerekli enum/check constraint'leri tanımla: araç sınıfı, uzunluk bandı, tahmini dolma süresi, ilan durumu, rezervasyon durumu, hareket türü.
- [ ] UUID primary key, foreign key, `created_at`, `updated_at` ve gerekli indeksleri ekle.
- [ ] Koordinat ve tarih alanları için geçerli aralık/format kontrolleri ekle.
- [ ] Kullanıcıların yalnızca kendi profilini ve izin verilen kendi kayıtlarını görüp değiştirmesini sağlayan RLS politikalarını yaz.
- [ ] İlanların herkese açık okunmasında yalnızca gerekli alanları aç; özel kullanıcı verisini ayır.
- [ ] Storage bucket'larını private/public ihtiyaçlarına göre ayır; yükleme ve okuma politikalarını yaz.
- [ ] `SECURITY DEFINER` RPC'lerde sabit `search_path`, minimum EXECUTE yetkisi ve `auth.uid()` kontrolü uygula.
- [ ] Token ledger kayıtlarını istemci güncellemesine/ silmesine kapat; append-only tasarla.
- [ ] Tehdit modeli oluştur: yetki yükseltme, sahte konum, spam ilan, dosya saldırısı, çift ödül, yarış koşulu.
- [ ] RLS için hem izin verilen hem reddedilmesi gereken senaryolara test yaz.

## Eklenen maddeler
- [ ] Her tablo migration'ında açık `GRANT` yaz; yeni tablolar Data API'ye kendiliğinden açılmayabilir.
- [ ] Tablolar: `user_roles`, `audit_log`, `consents` (onaylanan metin sürümü ve zamanı).
- [ ] Konum sorguları için PostGIS `geography` ve GiST indeksi.
- [ ] RPC hız sınırlarını veritabanında uygula.
- [ ] RLS ve RPC testlerini `supabase/tests` altında otomatikleştir (`npm run db:test`).

## Kabul kriterleri
- [ ] Anonim veya başka kullanıcı hesabı ile özel veriye erişilemiyor.
- [ ] İstemci doğrudan token/ödül yazamıyor.
- [ ] Migration sıfırdan uygulanabiliyor.
