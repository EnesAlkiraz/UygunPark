# Faz 6 — Yola çıkma, kilitleme ve varış

## TODO
- [ ] `Yola çık` işlemini atomik RPC ile uygula.
- [ ] İlanı 10 dakika boyunca tek kullanıcıya kilitle; aynı anda gelen isteklerde yalnızca biri başarılı olsun.
- [ ] Kilit sahibini, başlangıç ve bitiş zamanını sunucu saatine göre kaydet.
- [ ] Süresi dolan kilidi yeni kullanıcılar için otomatik geçersiz say; gerektiğinde temizleme işi ekle.
- [ ] Kullanıcının konumunu yalnızca `Park ettim` butonuna bastığında al.
- [ ] Hedefe 30 metre içinde olma kontrolünü sunucu tarafında doğrula; GPS doğruluğu ve kötüye kullanım sınırlarını değerlendir.
- [ ] Demo varış anahtarını yalnızca development/demo ortamında etkinleştir; production'da derleme ve sunucu tarafında kapat (anahtar `VITE_` gizlisi olarak tutulmaz).
- [ ] `Yer dolmuş` işleminde ilanı kapatacak güvenli durum geçişi uygula.
- [ ] `Yanlış / boş değil` raporlarını kullanıcı ve ilan bazında kaydet.
- [ ] İki farklı doğrulanmış kullanıcı raporunda ilanı kapatacak atomik kuralı uygula.
- [ ] Aynı kullanıcının tekrarlı rapor göndermesini engelle.
- [ ] İptal, süre aşımı, bağlantı kopması ve tekrar deneme senaryolarını test et.

## Eklenen maddeler
- [ ] Kullanıcı başına tek aktif kilit; kendi ilanını kilitleyemez.
- [ ] Kilidi satır kilidi veya koşullu `update` ile al; süre dolumu sorgu anında da denetlensin.
- [ ] GPS doğruluk (accuracy) eşiğini uygula; tarayıcı konumu taklit edilebilir, 30 m kontrolünü tek güvence sayma.
- [ ] İki rapor kuralında yeni/şüpheli hesapların kötüye kullanımını sınırla.
- [ ] Seçilen harita uygulamasında yol tarifi açma bağlantısı ekle.

## Kabul kriterleri
- [ ] Aynı ilana eşzamanlı iki rezervasyon açılamıyor.
- [ ] Kilit 10 dakika sonunda yeniden kullanılabilir.
- [ ] Üretim ortamında demo varış atlatması çalışmıyor.
