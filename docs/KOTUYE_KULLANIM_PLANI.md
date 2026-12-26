# Rate limit, bot/spam ve kötüye kullanım planı

Yerel/demo. Canlı WAF, CAPTCHA ve kota uyarısı kurulmaz; mevcut kontroller ve üretim adımları yazılıdır.

## Şu an kodda olanlar

| Kontrol | Nerede |
|---------|--------|
| RPC hızı | `rpc_begin`: saatlik pencere, `rpc_hits`. Örnek: ilan 5/saat, bildirim 30/saat, yola çık 10/saat, varış 20/saat, ödül 10/saat. Aşım: `53400` / «istek sınırı». |
| Günlük ilan | Kullanıcı başına 24 saatte 5 ilan (RPC). İstemci `DAILY_LIMIT` aynı kuralı yansıtır; asıl sınır sunucudadır. |
| Paylaşım soğuması | 20 sn (`COOLDOWN_MS`) sunucuda. |
| Idempotency | `idempotency_keys`; çift tıklama aynı yanıtı döner. |
| Kilit | Kullanıcı ve ilan başına tek aktif rezervasyon. |
| Ödül çifti | 24 saatte aynı çift için en fazla bir ödüllü eşleşme; günlük ödül tavanı. |
| Konum | Doğruluk ≤ 50 m; varış 150 m. `demo_arrival_bypass` varsayılan kapalı. |
| Dosya | Tür, 5 MB bucket, yol = kullanıcı kimliği, EXIF/GPS temizliği. |
| Giriş | İstemci `loginGuard`: 10 dk içinde 8 deneme. Bu tek başına bot koruması değildir. |
| Moderasyon | Rapor kuyruğu; `repeat_pair` (7 günde ≥ 3) ve `new_accounts` (24 saatte ≥ 5). Askıya alma, ilan kapatma, `audit_log`. |
| RLS | Yazma RPC; `rpc_hits` istemciye kapalı. |

## Bot / spam

- Arama ve yazma `authenticated` ister; `anon` RPC çalıştırmaz.
- CAPTCHA demo’da yok. Kamuya açık kayıtta üretimde Supabase Auth rate limit + isteğe bağlı CAPTCHA (hCaptcha/Turnstile) eklenir.
- Sahte GPS tamamen engellenemez; doğruluk, mesafe, çift sınırı ve moderasyon ile sınırlanır (`docs/TEHDIT_MODELI.md`).

## İzleme planı (üretim taslağı)

1. `rpc_hits` üzerinde saatlik aşım sayısı; eşik aşımında uyarı.
2. `admin_get_moderation_dashboard` abuse sinyalleri günlük bakış.
3. Auth başarısız giriş ve kayıt hızı (Supabase Auth log).
4. Storage yükleme boyutu / hata oranı.
5. `53400` kullanıcıya genel mesaj; logda koordinat, kupon, sır yok.
6. Olay: hesabı askıya al, ilanı kapat, gerekirse anahtar yenile (`docs/ISLETIM_VE_IHLAL_PLANI.md`).

Canlı uyarı ve tatbikat: **N/A — yerel/demo**.
