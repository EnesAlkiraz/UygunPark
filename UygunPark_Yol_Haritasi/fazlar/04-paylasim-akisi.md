# Faz 4 — Boş park yeri paylaşımı

## TODO
- [ ] Paylaşım formunu adımlara ayır: araç sınıfları, uzunluk bandı, tahmini dolma süresi.
- [ ] Bu alanlar tamamlanmadan kamera/dosya seçme alanını kilitli tut.
- [ ] Fotoğraf çekme ve galeriden seçme desteği ekle.
- [ ] Görseli yüklemeden önce sıkıştır; dosya boyutu, MIME türü ve çözünürlük sınırı koy.
- [ ] EXIF ve fotoğraftaki GPS metaverisini temizle.
- [ ] GPS iznini yalnızca paylaşım eyleminde iste; izin reddedilirse harita üzerinden pin seçimine izin ver.
- [ ] Harita pinini sürükleyerek düzeltme özelliği ekle.
- [ ] Sunucu tarafında koordinat, fotoğraf, zorunlu alan ve kullanıcı yetkisini doğrula.
- [ ] İlanı `open` durumunda oluştur; paylaşım anında jeton verme.
- [ ] Spam/tekrar ilan kontrolleri, gönderim cooldown'u ve raporlama mekanizması ekle.
- [ ] Fotoğraf yükleme başarısız olursa yetim dosya temizliği ve tekrar deneme akışını ele al.

## Eklenen maddeler
- [ ] Fotoğrafta plaka/yüz uyarısı; "fotoğrafta kişi ve plaka olmasın" kuralı ve bildirme düğmesi.
- [ ] EXIF temizliği istemcide (yeniden kodlama) yapılsa da sunucuda (Edge Function) doğrula/yeniden kodla.
- [ ] Fotoğrafları private bucket'ta tut; kısa süreli imzalı URL kullan.
- [ ] İlana istemcinin ürettiği idempotency anahtarı ekle (çift gönderim).
- [ ] Paylaşanın kendi ilanını iptal etmesini ekle.
- [ ] HEIC ve ekran yönü (rotation) senaryolarını iPhone'da test et.

## Kabul kriterleri
- [ ] Ön seçimler tamamlanmadan fotoğraf alanı açılamıyor.
- [ ] İlan açıldığında otomatik ödül oluşmuyor.
- [ ] Fotoğraf ve konum doğru ilanla ilişkilendiriliyor.
