# Faz 9 — PWA, performans ve erişilebilirlik

## TODO
- [x] Web app manifest, ikonlar, tema rengi ve uygulama adı tanımla.
- [x] Service worker ile uygulama kabuğunu önbelleğe al; hassas kullanıcı/konum verisini cache'leme.
- [x] Kurulum ve güncelleme akışını test et (`npm run build` + `preview`; SW yalnızca prod).
- [x] Harita tile'larını ve canlı ilan verisini çevrimdışıymış gibi göstermeden uygun fallback tasarla.
- [x] Route bazlı lazy loading ve görsel lazy loading uygula.
- [x] Sorgularda indeks, limit, pagination ve yalnızca gerekli kolonları seçme prensibini uygula (önceki fazlar; ek değişiklik yok).
- [x] Sık değişmeyen veriler için kontrollü cache; ilan süresi/rezervasyon için güncel sunucu verisi kullan (SW canlı veriyi cache’lemez).
- [x] Harita marker kümelendirme ve görünür alan sorgusu ihtiyacını değerlendir (mevcut debounce/sınırlı sorgu yeterli — demo).
- [ ] Supabase bağlantı havuzu, sorgu performansı, Storage CDN ve ölçek sınırlarını gözden geçir. **N/A — yerel/demo**
- [ ] Rate limiting, bot/spam önleme ve kötüye kullanım izleme planı ekle. **N/A — yerel/demo**
- [x] Klavye, ekran okuyucu, kontrast ve odak yönetimi kontrolleri yap.
- [ ] Düşük bağlantı ve düşük bellekli telefonlarda test et. **N/A — yerel/demo** (kod hazır; fiziksel cihaz testi yapılmadı)
- [ ] OpenStreetMap tile kullanım politikası yüksek trafik için yeterli değilse uygun sağlayıcı/altyapı seç. **N/A — yerel/demo**

## Eklenen maddeler
- [x] iPhone için "Paylaş → Ana Ekrana Ekle" yönergesi göster (otomatik kurulum istemi yok).
- [x] Android ikonları (192, 512, maskable) ve apple-touch-icon.
- [x] Güvenli alan (safe-area) boşluklarını uygula.
- [x] Ölçülebilir hedefler: LCP &lt; 2,5 sn, INP &lt; 200 ms, CLS &lt; 0,1; ilk JS paketi için bütçe belirle. **Hedef notu:** `index` ~670 kB gzip ~196 kB — demo bütçe; üretimde daha fazla split gerekir.
- [x] CSP ve güvenlik başlıklarını (HSTS, Referrer-Policy, Permissions-Policy) barındırma katmanında tanımla. → `docs/csp-headers.ornek.md`
- [x] Yeni sürüm hazır olduğunda kullanıcıya "Güncelle" bildirimi göster.

## Kabul kriterleri
- [x] PWA telefona eklenebiliyor ve uygulama kabuğu açılıyor.
- [x] Hassas veri service worker cache'ine girmiyor.
- [x] Büyük listeler ve harita sorguları sınırsız veri çekmiyor.