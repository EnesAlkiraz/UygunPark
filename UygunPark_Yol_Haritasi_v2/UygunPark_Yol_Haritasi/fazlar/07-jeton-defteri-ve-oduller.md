# Faz 7 — Jeton defteri ve stoklu ödüller

## TODO
- [x] Bakiye sütunu oluşturma; bakiye `token_ledger` toplamından hesaplanmalı.
- [x] Ledger kayıtlarını append-only yap; istemciden INSERT/UPDATE/DELETE kapalı olsun.
- [x] Ödül dağıtımını tek atomik RPC içinde yap.
- [x] Park eden kullanıcıya 1, paylaşana 2 jeton yazılmasını doğrula.
- [x] Aynı ilan için birden fazla ödül üretilmesini unique constraint/idempotency ile engelle.
- [x] Aynı iki kullanıcı arasında kayan 24 saat içinde en fazla 1 ödüllü eşleşme kuralını veritabanında uygula.
- [x] Kullanıcı çiftini sıralı/canonical biçimde saklayarak ters yönlü eşleşme açığını önle.
- [x] Jeton hareketlerini açıklama, tür, kaynak ilan ve zaman bilgisiyle göster.
- [x] Ödül havuzunda ürün, jeton bedeli, stok, aktiflik ve geçerlilik alanlarını tut.
- [x] Akaryakıt, Yemeksepeti ve Spotify kuponlarını stoklu kayıt olarak yönet; canlı API entegrasyonu yapma.
- [x] Kupon tüketimini stoktan atomik düş; aynı kuponun iki kullanıcıya verilmesini engelle.
- [x] Kupon kodlarını yetkisiz kullanıcılara göstermeyen erişim politikası kur.
- [x] Yönetici stok ekleme/kupon tanımlama işlemlerini güvenli yönetim yetkisine bağla.
- [x] Yetersiz bakiye, tükenen stok ve tekrar istek senaryolarını test et.

## Eklenen maddeler
- [x] Ödül tetikleyicisini açıkça tanımla: yalnızca sunucuda doğrulanmış varış.
- [x] Günlük ödül tavanı ve çoklu hesap (karşılıklı farming) kontrolü.
- [x] Kupon kodu yalnızca sahibine, kullanım anında gösterilsin; loglanmasın.
- [x] Bakiye kontrolü ve harcamayı aynı transaction içinde kilitle (çift harcama).
- [x] Kupon son kullanma tarihi ve hatalı kupon için iade süreci.

## Kabul kriterleri
- [x] Aynı park yeri için çift ödül çıkmıyor.
- [x] 24 saatlik kullanıcı çifti sınırı ters yönde de geçerli.
- [x] Bakiye yalnızca hareketlerden hesaplanıyor.
- [x] Kupon stoku eşzamanlı taleplerde eksiye düşmüyor.