# CSP ve güvenlik başlıkları (örnek — barındırma katmanı)

Yerel/demo ortamında Vite dev sunucusu bu başlıkları eklemez. Üretimde ters proxy / CDN (nginx, Cloudflare, Vercel vb.) üzerinde tanımlanır.

```nginx
# Örnek nginx snippet — değerleri ortama göre sıkılaştırın
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(self), camera=(self), microphone=()" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co https://tile.openstreetmap.org https://*.cartocdn.com; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
```

- Supabase ve harita tile URL’lerini `img-src` / `connect-src` içinde gerçek ortam değişkenlerine göre güncelleyin.
- Service worker aynı origin’de `/sw.js` olarak sunulmalıdır.