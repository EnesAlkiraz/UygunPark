# Durum
- Faz 06: `Yola çık` / `Park ettim`, 10 dk RPC kilidi, iptal ve yer dolmuş; haritada yol tarifi.
- Sunucu: `start_departure`, `confirm_arrival` (30 m), `cancel_reservation`, `mark_spot_gone`; migration `20261218170000_reservation_arrival_flow.sql`.
- Demo: mock rezervasyon kuralları; `import.meta.env.DEV` ile varış atlatma (üretimde kapalı).
- Yanlış/boş raporu: kullanıcı+ilan tekil, 2 doğrulanmış `invalid` ile kapanır.
- `npm run check` geçti.