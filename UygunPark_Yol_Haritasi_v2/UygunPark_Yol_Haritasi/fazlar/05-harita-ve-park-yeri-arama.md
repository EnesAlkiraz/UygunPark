# Faz 5 — Harita ve uygun park yeri arama

## TODO
- [x] Leaflet ve OpenStreetMap haritasını kur; tile sağlayıcısının kullanım koşullarını incele.
- [x] Harita pinlerinde kalan süre rengini uygula: 10 dk üstü yeşil, 5–10 dk kehribar, 5 dk altı mercan.
- [x] İlk açılışta araç sınıfını profilden al; kullanıcı değiştirebilsin.
- [x] Yalnızca seçilen araç sınıfına uygun, açık ve süresi geçmemiş ilanları getir.
- [x] Mesafeye göre sıralama ve sınırlı sonuç/pagination uygula.
- [x] Kalan süre 5 dakikanın altındaysa sıralamada alta indir.
- [x] Mesafe hesabını koordinatlardan yap; hassas konumu yalnızca arama anında kullan.
- [x] Alt kartta fotoğraf, kalan dakika, uzunluk bandı, mesafe ve işlem butonlarını göster.
- [x] İlan ayrıntısında son güncelleme ve ilan yaşını göster.
- [x] Harita yüklenemediğinde liste görünümüne düş.
- [x] Eski/konumu geçersiz ilanları filtrele; istemci saatine tek başına güvenme.

## Eklenen maddeler
- [x] Sorguyu görünür alan + yarıçap + sonuç limiti ile sınırla.
- [x] Süre hesabında sunucu zamanını kullan.
- [x] Canlı güncelleme için önce aralıklı yenileme; Realtime yalnızca gerekirse.
- [x] OSM atfını göster, Referer başlığını engelleme, tile adresini değiştirilebilir tut.
- [x] Adres arama: N/A - yerel/demo.

## Kabul kriterleri
- [x] SUV arayan kullanıcıya SUV için işaretlenmiş ilanlar dışında sonuç gösterilmiyor.
- [x] Süresi geçmiş ilanlar sonuçlarda görünmüyor.
- [x] Harita ve liste mobil ekranda kullanılabilir.