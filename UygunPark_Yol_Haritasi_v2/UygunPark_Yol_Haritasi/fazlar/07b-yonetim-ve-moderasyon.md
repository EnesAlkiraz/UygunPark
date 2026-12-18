# Faz 7b — Yönetim, moderasyon ve bildirim

## TODO
- [x] Yönetici rolünü sunucuda tut (`user_roles` / `is_app_admin`); MFA N/A — yerel/demo (tasarımda zorunlu).
- [x] `/yonetim`: rapor kuyruğu, ilan kaldırma, askıya alma, kupon stoğu.
- [x] Yönetici işlemleri `audit_log` (append-only).
- [x] Askıya alınan: ilan, kilit, ödül engeli (RPC + demo).
- [x] Kötüye kullanım sinyalleri listesi (tekrar çift, yeni hesap eşiği).
- [x] Haksız ödül ters kayıt; eksi bakiye: harcama `balance >= maliyet` ile kilitlenir.
- [x] İtiraz/destek formu (uygulama içi kayıt).
- [x] Uygulama içi uyarı bandı; Web push N/A.

## Kabul kriterleri
- [x] Yetkisiz kullanıcı yönetim RPC ve `/yonetim` ekranına erişemez.
- [x] Her yönetici işlemi kayıt altında (demo: yerel audit).