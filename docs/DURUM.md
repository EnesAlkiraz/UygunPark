# Durum
- **Park ettim:** Kart ve detayda doğrudan akış; 100 m GPS + fotoğraf; kendi ilanda yok.
- Demo varış doğruluğu 150 m; canlı kural 50 m kalır.
- Onayda ilan kapanır; park +1 / paylaşım +2; aynı ilanda çift ödül yok.
- Jeton sayacı varış sonrası yenilenir. Demo tohumlar 100 m içinde.
- Konumum haritayı odaklar; paylaşım GPS/son bilinen konum alır.
- İlan kartı/detay: «Konuma git» ve «Bildir» duruyor. Yaş satırına üst boşluk eklendi.
- Yerel mock arka plan korunur. PWA ikonları yeni logo; `CACHE_VERSION` 5.
- Canlı DB için `confirm_park` migration dosyası eklendi; çalıştırılmadı.
- `npm run check` geçti (49 test, build OK).
