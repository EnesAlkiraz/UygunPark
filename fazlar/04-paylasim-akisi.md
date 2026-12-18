# Faz 4 — Boş park yeri paylaşımı

## TODO
- [x] Paylaşım formunu adımlara ayır: araç sınıfları, uzunluk bandı, tahmini dolma süresi.
- [x] Bu alanlar tamamlanmadan kamera/dosya seçme alanını kilitli tut.
- [x] Fotoğraf çekme ve galeriden seçme desteği ekle.
- [x] Görseli yüklemeden önce sıkıştır; dosya boyutu, MIME türü ve çözünürlük sınırı koy.
- [x] EXIF ve fotoğraftaki GPS metaverisini temizle.
- [x] GPS iznini yalnızca paylaşım eyleminde iste; izin reddedilirse harita üzerinden pin seçimine izin ver.
- [x] Harita pinini sürükleyerek düzeltme özelliği ekle.
- [x] Sunucu tarafında koordinat, fotoğraf, zorunlu alan ve kullanıcı yetkisini doğrula.
- [x] İlanı `open` durumunda oluştur; paylaşım anında jeton verme.
- [x] Spam/tekrar ilan kontrolleri, gönderim cooldown'u ve raporlama mekanizması ekle.
- [x] Fotoğraf yükleme başarısız olursa yetim dosya temizliği ve tekrar deneme akışını ele al.

## Eklenen maddeler
- [x] Fotoğrafta plaka/yüz uyarısı; "fotoğrafta kişi ve plaka olmasın" kuralı ve bildirme düğmesi.
- [x] EXIF temizliği istemcide (yeniden kodlama) yapılsa da sunucuda (Edge Function) doğrula/yeniden kodla. N/A - yerel/demo.
- [x] Fotoğrafları private bucket'ta tut; kısa süreli imzalı URL kullan.
- [x] İlana istemcinin ürettiği idempotency anahtarı ekle (çift gönderim).
- [x] Paylaşanın kendi ilanını iptal etmesini ekle.
- [x] HEIC ve ekran yönü (rotation) senaryolarını iPhone'da test et. N/A - yerel/demo.

## Kabul kriterleri
- [x] Ön seçimler tamamlanmadan fotoğraf alanı açılamıyor.
- [x] İlan açıldığında otomatik ödül oluşmuyor.
- [x] Fotoğraf ve konum doğru ilanla ilişkilendiriliyor.
