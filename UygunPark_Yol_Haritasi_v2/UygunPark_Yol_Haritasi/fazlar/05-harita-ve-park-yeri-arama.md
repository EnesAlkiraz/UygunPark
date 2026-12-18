# Faz 5 — Harita ve uygun park yeri arama

## TODO
- [ ] Leaflet ve OpenStreetMap haritasını kur; tile sağlayıcısının kullanım koşullarını incele.
- [ ] Harita pinlerinde kalan süre rengini uygula: 10 dk üstü yeşil, 5–10 dk kehribar, 5 dk altı mercan.
- [ ] İlk açılışta araç sınıfını profilden al; kullanıcı değiştirebilsin.
- [ ] Yalnızca seçilen araç sınıfına uygun, açık ve süresi geçmemiş ilanları getir.
- [ ] Mesafeye göre sıralama ve sınırlı sonuç/pagination uygula.
- [ ] Kalan süre 5 dakikanın altındaysa sıralamada alta indir.
- [ ] Mesafe hesabını koordinatlardan yap; hassas konumu yalnızca arama anında kullan.
- [ ] Alt kartta fotoğraf, kalan dakika, uzunluk bandı, mesafe ve işlem butonlarını göster.
- [ ] İlan ayrıntısında son güncelleme ve ilan yaşını göster.
- [ ] Harita yüklenemediğinde liste görünümüne düş.
- [ ] Eski/konumu geçersiz ilanları filtrele; istemci saatine tek başına güvenme.

## Eklenen maddeler
- [ ] Sorguyu görünür alan + yarıçap + sonuç limiti ile sınırla.
- [ ] Süre hesabında sunucu zamanını kullan.
- [ ] Canlı güncelleme için önce aralıklı yenileme; Realtime yalnızca gerekirse.
- [ ] OSM atfını göster, Referer başlığını engelleme, tile adresini değiştirilebilir tut.
- [ ] Adres arama eklenirse sağlayıcı kullanım koşullarını ayrıca kontrol et.

## Kabul kriterleri
- [ ] SUV arayan kullanıcıya SUV için işaretlenmiş ilanlar dışında sonuç gösterilmiyor.
- [ ] Süresi geçmiş ilanlar sonuçlarda görünmüyor.
- [ ] Harita ve liste mobil ekranda kullanılabilir.
