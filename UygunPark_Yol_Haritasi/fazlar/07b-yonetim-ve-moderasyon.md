# Faz 7b — Yönetim, moderasyon ve bildirim

## TODO
- [ ] Yönetici rolünü sunucuda tut (kullanıcının değiştirebildiği metadata'ya güvenme); yönetici hesaplarında MFA zorunlu olsun.
- [ ] Basit yönetim ekranı: rapor kuyruğu, ilan kaldırma, kullanıcı askıya alma, kupon stoğu.
- [ ] Yönetici işlemleri için değiştirilemez audit kaydı.
- [ ] Askıya alınan kullanıcı ilan, kilit ve ödül işlemi yapamasın (RPC seviyesinde).
- [ ] Kötüye kullanım sinyalleri: imkânsız hız, hep aynı kullanıcılar, çok sayıda yeni hesap.
- [ ] Haksız ödülü ters kayıtla düzelt (ledger silinmez). Eksi bakiye kuralını belirle.
- [ ] Kullanıcı için itiraz ve destek kanalı.
- [ ] Bildirim ihtiyacını değerlendir; ilk sürümde uygulama içi yeterli. Web push eklenirse izni açık eylemle iste.

## Kabul kriterleri
- [ ] Yetkisiz kullanıcı yönetim işlevlerine RPC üzerinden de erişemiyor.
- [ ] Her yönetici işlemi kayıt altında.
