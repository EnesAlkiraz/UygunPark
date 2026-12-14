# UygunPark — Geliştirme Yol Haritası

Bu paket, UygunPark uygulamasını Cursor ile güvenli ve kontrollü biçimde geliştirmek için hazırlanmıştır. Her faz ayrı Markdown dosyasındadır. Fazları sırayla tamamlayın; bir fazın kabul kriterleri sağlanmadan sonraki faza geçmeyin.

## Teknoloji yığını
- React + TypeScript + Vite
- Tailwind CSS
- Supabase: Auth, PostgreSQL, Storage, RLS, SECURITY DEFINER RPC
- Leaflet + OpenStreetMap
- PWA

## Önerilen sıra
0. `fazlar/00-urun-kararlari-ve-hukuk.md`
1. `fazlar/01-proje-temeli-ve-mimari.md`
2. `fazlar/02-veritabani-ve-guvenlik.md`
3. `fazlar/03-kimlik-ve-profil.md`
4. `fazlar/04-paylasim-akisi.md`
5. `fazlar/05-harita-ve-park-yeri-arama.md`
6. `fazlar/06-rezervasyon-ve-varis-akisi.md`
7. `fazlar/07-jeton-defteri-ve-oduller.md`
7b. `fazlar/07b-yonetim-ve-moderasyon.md`
8. `fazlar/08-arayuz-ve-kullanici-deneyimi.md`
9. `fazlar/09-pwa-performans-ve-erisilebilirlik.md`
10. `fazlar/10-test-guvenlik-ve-yayin.md`
11. `fazlar/11-yayin-sonrasi.md`

Faz 8 ve 9 ilkeleri (durum ekranları, erişilebilirlik, performans) her fazda baştan uygulanır; bu fazlar son kontroldür.

## Cursor ile çalışma
Kullanım rehberi: `docs/CURSOR_KULLANIM.md`. İnceleme özeti: `docs/INCELEME_RAPORU.md`. Gerçek kullanıcı verisini ve sırları Cursor'a vermeyin.

## Önemli ürün kararları ve ek güvenlik gereksinimleri
- Jeton bakiyesi ayrı bir kaynak alan değildir; değiştirilemez nitelikteki hareket defterinden hesaplanır.
- İstemci doğrudan jeton yazamaz, ödül veremez, ilan durumunu keyfî değiştiremez. Kritik işlemler RPC üzerinden ve sunucu tarafında doğrulanır.
- Aynı ilan için ödül işlemi idempotent olmalı; tekrar istek çift ödül üretmemelidir.
- Aynı kullanıcı çifti için 24 saatlik ödül sınırı ve ilan başına tek ödül veritabanı seviyesinde korunmalıdır.
- Konum yalnızca kullanıcı açıkça arama/varış işlemi başlattığında alınır; arka plan takibi yoktur.
- Fotoğraf EXIF/GPS metaverisi temizlenmeli; dosya türü, boyutu ve boyutları sunucuda doğrulanmalıdır.
- Açık harita verisi ve tile sağlayıcısının kullanım koşulları/limitleri kontrol edilmeli; yüksek trafikte uygun tile altyapısı planlanmalıdır.
- İlk sürümde kuponlar stoklu ve yönetilebilir havuzdan verilir; canlı üçüncü taraf entegrasyonu yoktur.
- Demo varış anahtarı yalnızca geliştirme/demo ortamında bulunmalı, üretim derlemesinde kapalı olmalıdır.

## Genel tamamlanma tanımı
- TypeScript kontrolü ve üretim derlemesi başarılı.
- İlgili testler geçiyor.
- RLS ve negatif yetki testleri yapıldı.
- Mobil ekranlarda temel akışlar denenmiş durumda.
- Fazın kabul kriterleri karşılanmış ve dokümantasyon güncellenmiş.
