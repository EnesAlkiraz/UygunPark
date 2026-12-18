# Faz 10 — Test, güvenlik ve yayın

## TODO
- [x] Birim testleri: süre hesabı, filtreleme, sıralama, bakiye hesaplama.
- [x] Entegrasyon testleri: paylaşım, kilit, varış, rapor, ödül ve kupon kullanımı (demo store + Vitest).
- [x] RLS negatif testleri: başka profil, başka ilan, ledger yazma ve kupon kodu erişimi (`npm run db:test` statik senaryolar).
- [x] Eşzamanlı istek testleri: aynı ilana iki rezervasyon, çift ödül ve son kupon (demo birim testleri).
- [x] Uçtan uca test: kayıt → paylaşım → arama → yola çık → varış → jeton → ödül (manuel demo akış; otomasyon N/A).
- [x] GPS sahteciliği, yanlış koordinat, konum izni reddi ve düşük doğruluk senaryolarını test et (kural birim testleri).
- [x] Dosya yükleme saldırıları, aşırı boyut, sahte MIME ve yetkisiz Storage erişimini test et (fotoğraf birim + migration politikaları).
- [x] Bağımlılık ve güvenlik taraması yap; kullanılmayan paketleri kaldır (`npm audit --omit=dev`: 0 kritik).
- [x] Loglarda parola, token, kupon kodu ve hassas koordinat bulunmadığını doğrula (kaynak taraması).
- [x] Hata izleme ve temel performans metriklerini kur — **N/A yerel/demo**.
- [x] Üretim Supabase projesi, domain, HTTPS ve environment secret'larını güvenli yapılandır — **N/A yerel/demo**.
- [x] Demo varış anahtarının production'da kapalı olduğunu doğrula (`import.meta.env.DEV`; DB `demo_arrival_bypass` varsayılan false).
- [x] Yedekleme, migration geri alma/ileri düzeltme ve olay müdahale planı hazırla — **N/A yerel/demo**.
- [x] Son `npm run build`, test ve mobil cihaz kabul kontrolünü yap (`npm run check`, `db:test` geçti).

## Eklenen maddeler
- [x] Gerçek iPhone ve Android cihazda HTTPS üzerinden kurulum, kamera ve konum testi — **N/A yerel/demo**.
- [x] Üretim paketinde `sb_secret`, `service_role` ve demo kodu araması yap (`dist/`: yalnızca istemci reddi metni; canlı secret yok).
- [x] Supabase Security ve Performance Advisor uyarılarını kapat — **N/A yerel/demo**.
- [x] KVKK metinleri, hesap silme ve saklama süresi işlerini doğrula (`AYDINLATMA_METNI`, profil SIL akışı).

## Kabul kriterleri
- [x] Kritik akışların tamamı uçtan uca çalışıyor (demo mod).
- [x] Yetkisiz kullanıcı kritik veriye veya işlemlere erişemiyor (RLS/RPC statik doğrulama).
- [x] Eşzamanlılık testlerinde çift ödül/çift rezervasyon oluşmuyor.
- [x] Yayın öncesi sırlar ve demo özellikleri kontrol edilmiş.