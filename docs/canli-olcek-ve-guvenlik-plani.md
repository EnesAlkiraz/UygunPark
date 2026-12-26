# Canlı ölçek ve güvenlik planı

Kaynak: `src/` sorguları, `supabase/migrations` indeksleri ve Storage politikaları, `public/sw.js`, `docs/csp-headers.ornek.md`. Canlı Supabase paneli ölçülmedi; aşağıdaki eşikler mevcut koda ve belgelenmiş sağlayıcı politikalarına dayanır.

İstemci yalnızca `sb_publishable_...` kullanır. Secret anahtar, service role ve veritabanı parolası `VITE_` değişkenine, Git’e veya tarayıcıya girmez. RLS kapatılmaz.

---

## 1. Bağlantı havuzu

Tarayıcı Postgres’e doğrudan bağlanmaz. `@supabase/supabase-js` tek örnek olarak PostgREST, Auth, Storage ve Realtime uçlarına gider (`src/lib/supabase.ts`). Pooler dizesi istemcide yoktur; bu doğru ayrımdır.

| Bağlantı türü | Kim kullanır | Karar |
|---------------|--------------|--------|
| HTTPS API (PostgREST / Auth / Storage / Realtime) | PWA | Mevcut yol. Havuz Supabase tarafında yönetilir. |
| Transaction pooler (Supavisor, port 6543) | Kısa ömürlü sunucu işleri, Edge Function, harici worker | Üretimde kullan. Prepared statement’ı transaction sonunda bırakır. |
| Session pooler veya doğrudan 5432 | Migration, `pg_dump`, uzun işlem, danışma kilidi | Yalnızca işletim. İstemciye konmaz. |

Kontrol listesi:

1. Dashboard → Database: aktif bağlantı, CPU, disk I/O. Plan limitine yaklaşınca uyarı.
2. `pg_stat_statements` ile yavaş sorgu. Eşik: p95 arama RPC > 300 ms veya bağlantı kullanımı > %70.
3. Realtime: her açık harita sekmesi `parking-spots-live` kanalı açar (`src/features/spots/spotRealtime.ts`). Kanal tavanı dolunca 30 sn yoklama yedek kalır; yeni özellik eklemeden önce eşzamanlı kanal sayısını izle.
4. `authenticated` + RLS aynı kalır. Pooler RLS’yi kaldırmaz.
5. `rpc_begin` kullanıcı başına `pg_advisory_xact_lock` alır; havuz bağlantısını işlem bitene kadar tutar. Saatlik yazma tavanları bu kilidin süresini sınırlar.

Ölçek tavanı (üretim taslağı, mevcut şema):

- İlan ömrü 30 dk, rezervasyon 10 dk → açık satır sayısı anlık taleple sınırlıdır; asıl yük arama + imzalı URL + Realtime’dır.
- Kullanıcı başına yazma RPC’leri `rpc_hits` ile tavanlıdır (bölüm 5).
- Arama RPC’sinde kullanıcı/saat tavanı yoktur; 30 sn yoklama + 400 ms debounce istemci tarafındadır. Kötüye kullanımda PostgREST kotası ve ileride arama için `rpc_begin` benzeri sayaç gerekir.

---

## 2. Sorgu performansı ve indeksler

### Mevcut indeksler

| İndeks | Tablo | Kullanım |
|--------|--------|----------|
| `parking_spots_geog_idx` (GiST) | `parking_spots.geog` | `st_dwithin` / `st_distance` |
| `parking_spots_status_expires_idx` | `(status, expires_at)` | açık + süresi dolmamış süzgeç |
| `spot_owners_owner_idx` | `spot_owners.owner_id` | kendi ilanları, günlük 5 ilan sayımı |
| `reservations_user_idx` | `(user_id, created_at)` | aktif rezervasyon |
| `reservations_one_active_user` / `_spot` (kısmi unique) | aktif kilit | yarış |
| `token_ledger_user_created_idx` | `(user_id, created_at)` | bakiye / hareket |
| `reward_pairs_window_idx` | çift + zaman | 24 saat ödül |
| `rpc_hits_window_idx` | `(user_id, action, created_at)` | hız sayacı |
| `vehicles_user_idx`, `consents_user_idx`, `spot_reports_spot_idx` | sahip sorguları | |
| `reward_redemptions_user_idx`, `reward_coupons_pool_idx` | ödül | |
| `support_requests_user_idx`, `user_notices_active_idx` | destek / bildirim | |
| `audit_log_created_idx` | denetim kuyruğu | |

### İstemci sorguları (limit ve kolon)

| Çağrı | Sınır | Not |
|-------|--------|-----|
| `search_open_parking_spots` | yarıçap 100–10 000 m, `limit` 1–50, `offset` | İstemci her seferinde `p_limit: 50`, `p_offset: 0` ister; UI `SEARCH_LIMIT` 20 ile sayfalar. |
| `get_parking_spot_detail` | tek `p_spot_id` | Yoksa tablo yedek okuması: gerekli kolonlar, `maybeSingle`. |
| `listOwnSpots` | `parking_spots` `limit(50)` | Önce `spot_owners` kimlik listesi limitsiz; kullanıcı başı satır günlük 5 ilan ile doğal olarak küçük. |
| `fetchLedger` | `limit(50)` | Gerekli kolonlar. |
| `fetchTokenBalance` | kullanıcının tüm `amount` satırları | İndeks var; satır sayısı ömür boyu birikir. Üretimde `sum` RPC’si. |
| `fetchRewardCatalog` | `active` + `stock > 0`, limit yok | Katalog birkaç satır; 50’yi aşarsa `limit` ekle. |
| `list_user_notices` | SQL `limit 20` | |
| `admin_get_moderation_dashboard` | rapor kuyruğu limitsiz `jsonb_agg` | Demo hacimde yeterli; üretimde kuyruk `limit` + sayfa. |

Harita: 400 ms debounce, önceki `AbortController` iptali, 30 sn yoklama yalnızca görünür sekmede, Realtime değişince yeniden arama.

### Bilinen sorgu riskleri

1. **GiST zayıflaması.** Güncel arama (`20261221180000_vehicle_commercial_search_radius.sql`) `st_y`/`st_x` `BETWEEN` kutu süzgeci kullanır. Yoğunlukta `s.geog && envelope` + `st_dwithin` ile GiST’e dön. Önce `EXPLAIN (ANALYZE, BUFFERS)` ile doğrula; migration bu turda yok.
2. **Sıralı imzalı URL.** Arama en fazla 50 satır için `createSignedUrl` döngüsü (`SIGNED_URL_SECONDS` = 60). Üretimde `createSignedUrls` toplu çağrı veya kısa ömürlü imza proxy’si.
3. **Storage SELECT yalnız sahip klasörü.** `spot_photos_select_own` başka kullanıcının nesnesine izin vermez. Arama satırı yine gelir; fotoğraf URL’si boş kalabilir. Genel bucket açılmaz. Çözüm: sunucu tarafı imza (service role yalnızca sunucuda) veya RLS’yi gevşetmeden imza RPC’si. Bu belge uygulama kodunu değiştirmez.
4. **Bakiye toplamı.** `token_ledger` tüm `amount` değerlerini çeker. Kullanıcı başı binlerce satırda RPC `sum` gerekir.
5. **`rpc_hits` / `idempotency_keys` büyümesi.** Pencere 3600 sn; üretimde periyodik purge (`docs/ISLETIM_VE_IHLAL_PLANI.md`).

Kontrol listesi:

- [ ] Canlıda arama RPC `EXPLAIN ANALYZE` (İstanbul kutusu, 10 km, `commercial` / `car`).
- [ ] `pg_stat_statements` ilk 10.
- [ ] Realtime mesaj hızı, yoğun saatte.
- [ ] Storage imza hata oranı (403 / boş URL).

---

## 3. Storage CDN

| Bucket | Genel | Boyut | MIME | Okuma |
|--------|-------|-------|------|--------|
| `spot-photos` | hayır | 5 MB (istemci çıktısı JPEG, kenar 1600, 1,5 MB; RPC 1–1 572 864 bayt) | JPEG / PNG / WebP | imzalı URL; politika sahip klasörü |
| `public-assets` | evet, salt okunur | 1 MB | PNG / WebP | `src/` şu an bu bucket’ı çağırmaz |

Kararlar:

1. `spot-photos` genel CDN ve `public = true` açılmaz. Konum fotoğrafı kişisel veriye yakındır; imzalı URL + kısa süre (arama 60 sn, detay 3600 sn) kalır.
2. Supabase Storage CDN, özel bucket’ta imzalı URL önbelleğini imza süresine bağlar. 60 sn URL uzun CDN TTL’si gerektirmez.
3. `public-assets` kullanılırsa genel okuma + CDN uygundur; yükleme yine sunucu/yönetici yolundan.
4. İstemci yüklemeden önce sıkıştırır; sunucu tür ve boyutu yeniden doğrular. EXIF/GPS istemci JPEG yeniden kodlamasıyla düşer.
5. Üretim uyarısı: Storage boyutu, egress, 4xx/5xx. Kota %70’te bak.
6. Orphan fotoğraf (ilan bitti, nesne duruyor): cron + liste; hesap silme zaten klasörü silmeyi dener.

Bant tahmini (kaba): 50 eşzamanlı harita kullanıcısı × 20 görünür kart × ~200 KB fotoğraf, 60 sn yenilemede, CDN’siz özel imzada onlarca MB/dk olabilir. Önce imza başarı oranı ve toplu imza; sonra gerekirse yalnızca başarılı imzalar için CDN.

---

## 4. Ölçek sınırları (özet kontrol listesi)

| Alan | Şu an | Canlı eşik / aksiyon |
|------|--------|----------------------|
| Bağlantı | İstemci HTTPS; pooler yok | Transaction pooler yalnız sunucu işleri; bağlantı > %70 uyarı |
| Arama | 50 satır, 10 km, debounce | p95 > 300 ms ise GiST zarfı + indeks gözden geçir |
| Marker | En fazla 20 (sayfa) / 50 (RPC) | 50 üstü görünür ilanda kümeleme |
| Fotoğraf | 1,5 MB JPEG, özel bucket | Toplu imza; egress uyarısı |
| Realtime | Tüm `parking_spots` değişimi | Kanal/mesaj kotası; gerekirse şehir filtresi (şema değişikliği ayrı iş) |
| Listeler | 20–50 | Limitsiz sorgu ekleme |
| Statik | Vite `dist/`, SW kabuk `CACHE_VERSION` 7 | İlk JS bütçesi; tile ve canlı veri SW’de yok |
| Tile | OSM varsayılan, `VITE_TILE_URL` | Bölüm 6 — yüksek trafikte OSM kapalı |

---

## 5. Rate limiting, bot/spam ve kötüye kullanım izleme

### Kodda ve SQL’de olanlar

| Kontrol | Uygulama |
|---------|----------|
| `rpc_begin` saatlik pencere | ilan 5, bildirim 30, yola çık 10, varış 20, park onay 20, iptal ilan 20, iptal rezervasyon 20, yer gitti 20, ödül 10, iade 10, destek 10, admin kapat 20, askı 10, ledger geri 10, stok 20. Aşım `53400`. |
| Günlük ilan | 24 saatte 5 (`create_parking_spot`) |
| Paylaşım soğuması | 20 sn |
| Idempotency | `idempotency_keys`; çift tıklama aynı yanıt |
| Kilit | kullanıcı ve ilan başına tek aktif rezervasyon |
| Ödül | 24 saatte aynı çift en fazla bir; kullanıcı başı günde 5 kazanç |
| Konum | doğruluk ≤ 50 m; varış 150 m; `demo_arrival_bypass` varsayılan kapalı |
| Dosya | yol = kullanıcı kimliği, tür, boyut |
| Askı | `require_active_user` yazma RPC’lerinde |
| Giriş | istemci `loginGuard`: 10 dk / 8 deneme — tek başına bot koruması değil |
| Moderasyon | rapor kuyruğu; `repeat_pair` (7 günde ≥ 3); `new_accounts` (24 saatte ≥ 5); `audit_log` |
| RLS | yazma RPC; `rpc_hits` istemciye kapalı |
| Auth yüzeyi | arama ve yazma `authenticated`; `anon` bu RPC’leri çalıştırmaz |

### Eksik korumalar

| Boşluk | Risk | Plan |
|--------|------|------|
| `search_open_parking_spots` ve `get_parking_spot_detail` için `rpc_begin` yok | Oturumlu hesap haritayı sık tarar, koordinat toplar | Üretim: arama için ayrı sayaç (ör. 60/saat) veya API gateway kotası. Şimdilik 30 sn yoklama + debounce. |
| Arama `require_active_user` çağırmaz | Askıdaki hesap okuyabilir | Yazma kapalı kalır; okumayı da `require_active_user` ile bağlamak ayrı migration. |
| CAPTCHA / Turnstile yok | Toplu kayıt | Kamuya açık kayıtta Supabase Auth rate limit + Turnstile. |
| Auth kotası uygulama kodunda yok | Kaba kuvvet, e-posta bombardımanı | Dashboard Auth rate limit; `loginGuard` yalnızca tarayıcı içi. |
| WAF / bot skoru yok | Scraping | Barındırma (Vercel/Cloudflare) bot fight + IP kotası. |
| Storage yükleme `rpc_begin` dışı | İlan öncesi fotoğraf denemesi | Bucket 5 MB + yol politikası; üretimde yükleme kotası. |
| `loginGuard` bellek içi | Sayfa yenilenince sıfırlanır | Sunucu Auth limiti asıl kontrol. |

Sahte GPS tamamen engellenemez; doğruluk, mesafe, çift sınırı ve moderasyon ile sınırlanır (`docs/TEHDIT_MODELI.md`).

### İzleme planı (uygulanabilir)

Günlük (15 dk):

1. `rpc_hits`: saatlik aşım (`53400`) sayısı, kullanıcı ve `action` kırılımı. Eşik: aynı kullanıcı 3 pencerede tavan veya 1 saatte 20 aşım → incele.
2. `admin_get_moderation_dashboard`: `repeat_pair`, `new_accounts`, rapor kuyruğu.
3. Auth log: başarısız giriş, kayıt hızı, doğrulanmamış hesap artışı.
4. Storage: yükleme boyutu, 4xx, imza hatası.
5. Realtime ve PostgREST 429/5xx.

Haftalık:

6. `pg_stat_statements` yavaş sorgu.
7. `rpc_hits` ve `idempotency_keys` satır sayısı; purge gecikmesi.
8. Askı / ilan kapatma / ledger geri alma (`audit_log`).

Olay:

9. Hesabı askıya al, ilanı kapat, gerekirse publishable + secret yenile (`docs/ISLETIM_VE_IHLAL_PLANI.md`).
10. Kullanıcıya genel mesaj; logda koordinat, kupon, sır yok.

Uyarı kanalı üretimde e-posta veya mevcut destek adresi. Demo’da bu tablo işletim listesidir; canlı pano kurulumu barındırma kararına bağlıdır.

Bot/spam sırası: Auth limiti → kayıt CAPTCHA → RPC sayaçları (mevcut) → arama sayacı → moderasyon sinyalleri → WAF.

---

## 6. OpenStreetMap tile politikası ve sağlayıcı kararı

Kaynak: [OSMF Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/). `tile.openstreetmap.org` bağışla yürür; SLA yoktur; yoğun veya ticari kullanımda erişim uyarısız kesilebilir.

Politika özeti (uygulama ile eşleşenler):

- Doğru HTTPS URL, görünür OSM atfı, tarayıcı `Referer` (Restrictive `Referrer-Policy` yasak; örnek CSP `strict-origin-when-cross-origin` uygundur).
- Toplu indirme, ön indirme, çevrimdışı paket yasak. Uygulama SW tile önbelleklemez; ön indirme yoktur.
- OSM, tarayıcının HTTP önbelleğine uyulmasını ister. SW’nin tile’ı `NEVER_CACHE` etmesi, tarayıcı HTTP önbelleğini kapatmaz.
- Ticari hizmetlerde erişimin geri alınabileceği açıkça yazılıdır.

Kod:

- `VITE_TILE_URL`; boşsa `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- Atıf: «© OpenStreetMap» (`SpotMap`, `PinMap`).
- CSP örneği: `img-src` içinde `tile.openstreetmap.org` ve `*.cartocdn.com`.

Trafik tahmini: bir harita oturumu (kaydırma/zoom) kabaca 20–80 raster karo. Günde birkaç yüz etkileşimli kullanıcı OSM bağış sunucusu için “yoğun” sınıra girebilir; kesin sayı OSM tarafından yayımlanmaz. Kamu yayını ve büyüme OSM’yi varsayılan üretim kaynağı yapmaz.

### Karar

| Ortam | Sağlayıcı |
|-------|-----------|
| Yerel / düşük trafikli demo | OSM varsayılanı kalır. Atıf görünür, önbellek/ön indirme yok, `Referer` açık. |
| Yüksek trafik, kamu yayını veya gelir | **OSM halka açık sunucusu kullanılmaz.** |

**Üretim seçimi: MapTiler Cloud Flex (veya Custom), raster XYZ 256 px.** Gerekçe: mevcut Leaflet `tileLayer` aynı kalır; ticari kullanım ücretli planda vardır; anahtar domain kısıtlıdır; kota ve destek OSM bağış sunucusundan ayrıdır. Şablon örneği: `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=DOMAIN_KISITLI_ANAHTAR`. OSM atfı ve MapTiler atfı birlikte gösterilir.

Yedekler (aynı `VITE_TILE_URL` anahtarı):

- **Stadia Maps** Starter ve üzeri (ticari; raster 1 kredi/karo). Ücretsiz katman ticari kullanıma kapalıdır.
- **CARTO** basemap, ticari planda aylık istek tavanı ile. Ücretsiz ticari kota düşüktür; anahtarsız istek filigran alabilir.
- Hacim büyürse kendi tile sunucusu ([switch2osm](https://switch2osm.org/)).

Ücretsiz MapTiler / Stadia / CARTO katmanları üretim ticari yayın için seçilmez.

Uygulama notları (kod bu turda değişmez):

1. Sağlayıcı hostunu CSP `img-src` listesine ekle (`docs/csp-headers.ornek.md`).
2. SW `NEVER_CACHE` listesine yeni tile hostunu ekle; aksi halde kabuk önbelleği tile yazabilir. Şu an OSM ve Carto vardır; MapTiler/Stadia yoktur.
3. `VITE_` içine yalnızca domain kısıtlı genel tile anahtarı konur; gizli sunucu anahtarı konmaz.
4. Sağlayıcı değişince atıf metnini güncelle; OSM katkısı görünür kalır.

---

## İlgili dosyalar

- `docs/OLCEK_VE_PERFORMANS.md`, `docs/KOTUYE_KULLANIM_PLANI.md`, `docs/HARITA_TILE.md` — önceki özetler
- `docs/ISLETIM_VE_IHLAL_PLANI.md`, `docs/TEHDIT_MODELI.md`, `docs/csp-headers.ornek.md`
- `supabase/migrations/20261218120000_init.sql`, `20261221180000_vehicle_commercial_search_radius.sql`
