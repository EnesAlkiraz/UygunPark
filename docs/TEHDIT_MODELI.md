# Tehdit modeli (demo)

Yerel/demo sürüm. Gerçek kimlik doğrulama ve kamu yayını yok.

- Yetki yükseltme: `user_roles` istemciye kapalı. RPC `auth.uid()` kullanır; `search_path` boş, `EXECUTE` yalnız `authenticated` (süre dolumu `service_role`).
- Sahte konum: ödül için doğruluk en fazla 50 m ve ilana 150 m. `demo_arrival_bypass` varsayılan kapalı; istemci yazamaz. Beyan kutusu kimlik değildir.
- Spam ilan: günde 5 ilan, RPC hız sayacı, aynı kullanıcının tek aktif kilidi.
- Dosya: `spot-photos` özel, yol kullanıcının kimliğiyle başlar, tür ve 5 MB sınırı. `public-assets` salt okunur.
- Çift ödül: ilan başına tek kazanç indeksi, 24 saat çift sınırı, bakiye hareket defterinden. Ledger UPDATE/DELETE kapalı.
- Yarış: kullanıcı ve çift danışma kilidi, durum geçiş tetikleri, idempotency anahtarı. Denetim kaydında koordinat ve kupon kodu yok.
- Ayrım: ilan satırında sahip kimliği yok; `spot_owners` yalnız sahibine açık.
