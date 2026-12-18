# Faz 7 — Jeton defteri ve stoklu ödüller

## TODO
- [ ] Bakiye sütunu oluşturma; bakiye `token_ledger` toplamından hesaplanmalı.
- [ ] Ledger kayıtlarını append-only yap; istemciden INSERT/UPDATE/DELETE kapalı olsun.
- [ ] Ödül dağıtımını tek atomik RPC içinde yap.
- [ ] Park eden kullanıcıya 1, paylaşana 2 jeton yazılmasını doğrula.
- [ ] Aynı ilan için birden fazla ödül üretilmesini unique constraint/idempotency ile engelle.
- [ ] Aynı iki kullanıcı arasında kayan 24 saat içinde en fazla 1 ödüllü eşleşme kuralını veritabanında uygula.
- [ ] Kullanıcı çiftini sıralı/canonical biçimde saklayarak ters yönlü eşleşme açığını önle.
- [ ] Jeton hareketlerini açıklama, tür, kaynak ilan ve zaman bilgisiyle göster.
- [ ] Ödül havuzunda ürün, jeton bedeli, stok, aktiflik ve geçerlilik alanlarını tut.
- [ ] Akaryakıt, Yemeksepeti ve Spotify kuponlarını stoklu kayıt olarak yönet; canlı API entegrasyonu yapma.
- [ ] Kupon tüketimini stoktan atomik düş; aynı kuponun iki kullanıcıya verilmesini engelle.
- [ ] Kupon kodlarını yetkisiz kullanıcılara göstermeyen erişim politikası kur.
- [ ] Yönetici stok ekleme/kupon tanımlama işlemlerini güvenli yönetim yetkisine bağla.
- [ ] Yetersiz bakiye, tükenen stok ve tekrar istek senaryolarını test et.

## Eklenen maddeler
- [ ] Ödül tetikleyicisini açıkça tanımla: yalnızca sunucuda doğrulanmış varış.
- [ ] Günlük ödül tavanı ve çoklu hesap (karşılıklı farming) kontrolü.
- [ ] Kupon kodu yalnızca sahibine, kullanım anında gösterilsin; loglanmasın.
- [ ] Bakiye kontrolü ve harcamayı aynı transaction içinde kilitle (çift harcama).
- [ ] Kupon son kullanma tarihi ve hatalı kupon için iade süreci.

## Kabul kriterleri
- [ ] Aynı park yeri için çift ödül çıkmıyor.
- [ ] 24 saatlik kullanıcı çifti sınırı ters yönde de geçerli.
- [ ] Bakiye yalnızca hareketlerden hesaplanıyor.
- [ ] Kupon stoku eşzamanlı taleplerde eksiye düşmüyor.
