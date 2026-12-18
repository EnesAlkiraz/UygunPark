# Durum
- Faz 07: `award_arrival_rewards` + `confirm_arrival`; demo/mock aynı kurallar; `/oduller` bakiye, hareketler, kupon.
- Migration `20261218180000_token_rewards_phase7.sql`: kupon havuzu, `redeem`/`refund`/`admin_restock`, Akaryakıt · Yemeksepeti · Spotify.
- Ledger append-only; bakiye hareket toplamı; günlük tavan 5; canonical 24 saat çift sınırı.
- Kupon kodu yalnızca RPC yanıtında; demo admin: `admin@uygunpark.demo`.
- `npm run check` geçti.