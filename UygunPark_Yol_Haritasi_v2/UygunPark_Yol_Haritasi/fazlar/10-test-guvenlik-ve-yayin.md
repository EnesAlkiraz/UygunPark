# Faz 10 — Test, güvenlik ve yayın

## TODO
- [ ] Birim testleri: süre hesabı, filtreleme, sıralama, bakiye hesaplama.
- [ ] Entegrasyon testleri: paylaşım, kilit, varış, rapor, ödül ve kupon kullanımı.
- [ ] RLS negatif testleri: başka profil, başka ilan, ledger yazma ve kupon kodu erişimi.
- [ ] Eşzamanlı istek testleri: aynı ilana iki rezervasyon, çift ödül ve son kupon.
- [ ] Uçtan uca test: kayıt → paylaşım → arama → yola çık → varış → jeton → ödül.
- [ ] GPS sahteciliği, yanlış koordinat, konum izni reddi ve düşük doğruluk senaryolarını test et.
- [ ] Dosya yükleme saldırıları, aşırı boyut, sahte MIME ve yetkisiz Storage erişimini test et.
- [ ] Bağımlılık ve güvenlik taraması yap; kullanılmayan paketleri kaldır.
- [ ] Loglarda parola, token, kupon kodu ve hassas koordinat bulunmadığını doğrula.
- [ ] Hata izleme ve temel performans metriklerini kur; kişisel veri toplamayı minimumda tut.
- [ ] Üretim Supabase projesi, domain, HTTPS ve environment secret'larını güvenli yapılandır.
- [ ] Demo varış anahtarının production'da kapalı olduğunu doğrula.
- [ ] Yedekleme, migration geri alma/ileri düzeltme ve olay müdahale planı hazırla.
- [ ] Son `npm run build`, test ve mobil cihaz kabul kontrolünü yap.

## Eklenen maddeler
- [ ] Gerçek iPhone ve Android cihazda HTTPS üzerinden kurulum, kamera ve konum testi.
- [ ] Üretim paketinde `sb_secret`, `service_role` ve demo kodu araması yap.
- [ ] Supabase Security ve Performance Advisor uyarılarını kapat.
- [ ] KVKK metinleri, hesap silme ve saklama süresi işlerini doğrula.

## Kabul kriterleri
- [ ] Kritik akışların tamamı uçtan uca çalışıyor.
- [ ] Yetkisiz kullanıcı kritik veriye veya işlemlere erişemiyor.
- [ ] Eşzamanlılık testlerinde çift ödül/çift rezervasyon oluşmuyor.
- [ ] Yayın öncesi sırlar ve demo özellikleri kontrol edilmiş.
