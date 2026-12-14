# Faz 9 — PWA, performans ve erişilebilirlik

## TODO
- [ ] Web app manifest, ikonlar, tema rengi ve uygulama adı tanımla.
- [ ] Service worker ile uygulama kabuğunu önbelleğe al; hassas kullanıcı/konum verisini cache'leme.
- [ ] Kurulum ve güncelleme akışını test et.
- [ ] Harita tile'larını ve canlı ilan verisini çevrimdışıymış gibi göstermeden uygun fallback tasarla.
- [ ] Route bazlı lazy loading ve görsel lazy loading uygula.
- [ ] Sorgularda indeks, limit, pagination ve yalnızca gerekli kolonları seçme prensibini uygula.
- [ ] Sık değişmeyen veriler için kontrollü cache; ilan süresi/rezervasyon için güncel sunucu verisi kullan.
- [ ] Harita marker kümelendirme ve görünür alan sorgusu ihtiyacını değerlendir.
- [ ] Supabase bağlantı havuzu, sorgu performansı, Storage CDN ve ölçek sınırlarını gözden geçir.
- [ ] Rate limiting, bot/spam önleme ve kötüye kullanım izleme planı ekle.
- [ ] Klavye, ekran okuyucu, kontrast ve odak yönetimi kontrolleri yap.
- [ ] Düşük bağlantı ve düşük bellekli telefonlarda test et.
- [ ] OpenStreetMap tile kullanım politikası yüksek trafik için yeterli değilse uygun sağlayıcı/altyapı seç.

## Eklenen maddeler
- [ ] iPhone için "Paylaş → Ana Ekrana Ekle" yönergesi göster (otomatik kurulum istemi yok).
- [ ] Android ikonları (192, 512, maskable) ve apple-touch-icon.
- [ ] Güvenli alan (safe-area) boşluklarını uygula.
- [ ] Ölçülebilir hedefler: LCP < 2,5 sn, INP < 200 ms, CLS < 0,1; ilk JS paketi için bütçe belirle.
- [ ] CSP ve güvenlik başlıklarını (HSTS, Referrer-Policy, Permissions-Policy) barındırma katmanında tanımla.
- [ ] Yeni sürüm hazır olduğunda kullanıcıya "Güncelle" bildirimi göster.

## Kabul kriterleri
- [ ] PWA telefona eklenebiliyor ve uygulama kabuğu açılıyor.
- [ ] Hassas veri service worker cache'ine girmiyor.
- [ ] Büyük listeler ve harita sorguları sınırsız veri çekmiyor.
