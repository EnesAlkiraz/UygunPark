# Faz 6 — Yola çıkma, kilitleme ve varış

## TODO
- [x] `Yola çık` işlemini atomik RPC ile uygula.
- [x] İlanı 10 dakika boyunca tek kullanıcıya kilitle; aynı anda gelen isteklerde yalnızca biri başarılı olsun.
- [x] Kilit sahibini, başlangıç ve bitiş zamanını sunucu saatine göre kaydet.
- [x] Süresi dolan kilidi yeni kullanıcılar için otomatik geçersiz say; gerektiğinde temizleme işi ekle.
- [x] Kullanıcının konumunu yalnızca `Park ettim` butonuna bastığında al.
- [x] Hedefe 30 metre içinde olma kontrolünü sunucu tarafında doğrula; GPS doğruluğu ve kötüye kullanım sınırlarını değerlendir.
- [x] Demo varış anahtarını yalnızca development/demo ortamında etkinleştir; production'da derleme ve sunucu tarafında kapat (anahtar `VITE_` gizlisi olarak tutulmaz).
- [x] `Yer dolmuş` işleminde ilanı kapatacak güvenli durum geçişi uygula.
- [x] `Yanlış / boş değil` raporlarını kullanıcı ve ilan bazında kaydet.
- [x] İki farklı doğrulanmış kullanıcı raporunda ilanı kapatacak atomik kuralı uygula.
- [x] Aynı kullanıcının tekrarlı rapor göndermesini engelle.
- [x] İptal, süre aşımı, bağlantı kopması ve tekrar deneme senaryolarını test et.

## Eklenen maddeler
- [x] Kullanıcı başına tek aktif kilit; kendi ilanını kilitleyemez.
- [x] Kilidi satır kilidi veya koşullu `update` ile al; süre dolumu sorgu anında da denetlensin.
- [x] GPS doğruluk (accuracy) eşiğini uygula; tarayıcı konumu taklit edilebilir, 30 m kontrolünü tek güvence sayma.
- [x] İki rapor kuralında yeni/şüpheli hesapların kötüye kullanımını sınırla.
- [x] Seçilen harita uygulamasında yol tarifi açma bağlantısı ekle.

## Kabul kriterleri
- [x] Aynı ilana eşzamanlı iki rezervasyon açılamıyor.
- [x] Kilit 10 dakika sonunda yeniden kullanılabilir.
- [x] Üretim ortamında demo varış atlatması çalışmıyor.