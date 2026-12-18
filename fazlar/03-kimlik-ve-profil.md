# Faz 3 — Kimlik doğrulama ve profil

## TODO
- [x] Supabase Auth ile kayıt, giriş, çıkış ve oturum yenilemeyi kur.
- [x] E-posta doğrulama ve parola sıfırlama akışlarını ekle.
- [x] İlk girişte profil kaydını güvenli şekilde oluştur.
- [x] Araç sınıfı seçimini (Binek, Sedan, SUV, Ticari) ekle.
- [x] İsteğe bağlı kapı açma payı tercihini ekle; varsayılanı açık ve anlaşılır biçimde belirt.
- [x] Profil düzenleme, hesap silme talebi ve oturum kapatma akışlarını tasarla.
- [x] Form doğrulama, rate limit/CAPTCHA ihtiyacı ve hesap deneme sınırlarını değerlendir.
- [x] Hassas bilgileri gereksiz toplamaktan kaçın; profil ekranında veri kullanımını açıkla.

## Eklenen maddeler
- [x] Kayıtta aydınlatma metni ile kullanım koşullarını ayrı ayrı sun; onay sürümünü kaydet.
- [x] Hesap silmeyi uçtan uca uygula: fotoğraflar, profil, ledger anonimleştirme.
- [x] CAPTCHA'yı ve sızdırılmış parola korumasını (planınız destekliyorsa) etkinleştir. (N/A - yerel/demo)
- [x] Auth yönlendirme adreslerini izin listesiyle sınırla; PWA içinde e-posta bağlantısı dönüşünü test et. (PWA dönüş: N/A - yerel/demo)
- [x] Üretim için özel SMTP ayarla. (N/A - yerel/demo)

## Kabul kriterleri
- [x] Kullanıcı yalnızca kendi profilini düzenleyebiliyor.
- [x] Oturum yokken korumalı ekranlara erişilemiyor.
- [x] Formlarda hata, yükleniyor ve başarı durumları var.
