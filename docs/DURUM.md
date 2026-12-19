# Durum
- **Teslim düzeltmesi:** Konumum haritayı odaklar ve mavi pin gösterir; paylaşım açılışta GPS/son bilinen konum alır.
- Paylaş: «Pini konuma taşı» güncel konuma gider; adres/koordinat yenilenir. İzin yoksa anlaşılır uyarı.
- İlan kartı/detay: «Konuma git» Google Haritalar açar; «Bildir» modalı yerel kayda yazar.
- Demo ilanlar kullanıcı konumunun yakınına alınır; süresi dolan tohum ilanlar yenilenir.
- Jeton: Kupon/Transfer düğmeleri geri bildirim verir. Profil ilan listesi çalışır.
- Yerel mock arka plan korunur. `CACHE_VERSION` 3.
- `npm run check` geçti (48 test, build OK).
