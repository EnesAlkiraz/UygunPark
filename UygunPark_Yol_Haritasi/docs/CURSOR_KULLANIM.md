# Cursor ile kullanım (size özel; Cursor'a bağlam olarak eklemeyin)

## İlk ayarlar
- Settings içinden Privacy Mode'u açın.
- `.cursorignore` yardımcı bir engeldir, kesin güvence değildir; gerçek sırları proje klasöründe tutmamaya çalışın.
- Terminal komutlarını otomatik çalıştırmayı kapalı tutun.
- Supabase MCP bağlarsanız yalnızca geliştirme projesine ve salt okunur bağlayın.

## Önerilen User Rules (Settings > Rules)
    Türkçe ve kısa yanıt ver. Onayım olmadan kapsam dışına çıkma, silme, deploy veya push yapma.
    Emin değilsen sor. Değişmeyen kodu tekrar yazdırma.

## Görev komutu şablonu
    @docs/DURUM.md @fazlar/<faz-dosyası>.md
    Yalnızca şu maddeyi yap: <madde>.
    Önce en fazla 5 satırlık plan ver, onayımı bekle.

## Token tasarrufu
- Her küçük görevde yeni sohbet açın; durum `docs/DURUM.md` ile taşınır.
- Tüm klasörü değil ilgili dosyaları @ ile ekleyin; hatanın yalnızca ilgili kısmını yapıştırın.
- Planlamada güçlü, küçük düzeltmelerde hızlı/ucuz model kullanın.
- Her çalışan adımdan sonra commit alın; bozulursa geri dönmek düzeltmekten ucuzdur.
