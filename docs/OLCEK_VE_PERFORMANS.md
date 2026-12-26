# Ölçek ve performans gözden geçirmesi

Yerel/demo. Canlı Supabase bağlantı havuzu, Storage CDN ve kota paneli ölçülmedi.

## Mevcut sınırlar

| Alan | Durum |
|------|--------|
| İstemci | Tek `@supabase/supabase-js` örneği; publishable anahtar. Pooler istemcide yok. |
| Arama | `search_open_parking_spots`: yarıçap 100–10 000 m, `limit` 1–50, `offset`. GiST `parking_spots_geog_idx`, `(status, expires_at)`. |
| Harita | 400 ms debounce, önceki istek iptali, 30 sn yoklama (yalnızca görünür sekme). UI en fazla 20 ilan. |
| Diğer listeler | `limit(50)` (ilan, ödül). |
| Fotoğraf | Girdi 8 MB; çıktı JPEG, kenar 1600, 1,5 MB. Bucket `spot-photos` özel, 5 MB, JPEG/PNG/WebP. İmzalı URL aramada 60 sn. |
| Statik | Vite `dist/`; SW yalnızca kabuk (`CACHE_VERSION` 7). Canlı ilan, konum, jeton ve tile önbelleğe alınmaz. |

## Bağlantı havuzu

Üretim taslağı (canlı ölçüm: **N/A — yerel/demo**):

1. Sunucusuz / kısa ömürlü istemciler için Supabase **Transaction pooler** (Supavisor) kullan.
2. Migration ve uzun işlemler için doğrudan Postgres veya session mode.
3. `authenticated` rolü ve RLS aynı kalır; pooler RLS’yi kaldırmaz.
4. Dashboard → Database → connection ve CPU; yavaş sorgu için `pg_stat_statements`.

## Storage CDN

`spot-photos` imzalı URL ile okunur; genel CDN açılmaz. `public-assets` salt okunur, 1 MB. Üretimde Storage CDN ve bant genişliği uyarısı kurulur. Demo hacimde varsayılan Storage yeter.

## Ölçek notları (üretim)

- Arama kutusunda `st_y`/`st_x` süzgeci GiST’i zayıflatabilir; yoğunlukta `geog && envelope` değerlendir.
- Her arama satırı için ayrı `createSignedUrl` (en fazla 50). Toplu imza veya kısa ömürlü proxy düşün.
- Marker sayısı demo’da kümelemeyi gerektirmez; görünür alanda 50 üstü ilan olursa kümeleme eklenir.
- `rpc_hits` ve `idempotency_keys` için periyodik purge (bkz. `docs/ISLETIM_VE_IHLAL_PLANI.md`).

## Düşük bağlantı / bellek

Kod: rota lazy load, görsel `loading="lazy"`, Leaflet dinamik import, çevrimdışı kabuk + fallback, tile/canlı veri SW’de yok.

Yerel deneme (`npm run build` + `preview`): dar mobil görünüm, Slow 3G benzeri kısıt, çevrimdışı kabuk. Fiziksel düşük bellekli telefon: **N/A — yerel/demo**.
