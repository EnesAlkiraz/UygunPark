# Kitle Kaynaklı Boş Park Yeri Paylaşımı İçin Kural Tabanlı Bir Progressive Web App Tasarımı

**Ders:** Yapay Zeka Projesi (Final Teslimi)
**Hazırlayan:** [Ad Soyad] · **Öğrenci No:** [No] · **Tarih:** [GG.AA.YYYY]

---

## 1. Başlık ve Özet

Bu çalışma, yayaların sokakta gördükleri boş park yerlerini paylaştığı, park yeri arayan sürücülerin ise araç sınıfına uygun ilanları mesafeye göre sıralı gördüğü bir Progressive Web App (PWA) tasarımını ve uygulamasını anlatır. Paylaşım ve park etme eylemleri, sunucu tarafında atomik işlemlerle yazılan bir jeton defteri (`token_ledger`) üzerinden ödüllendirilir. Jetonlar, stoklu bir kupon havuzundan ödül almak için harcanır.

Sistem; React, TypeScript, Vite ve Tailwind CSS istemcisi ile Supabase (Auth, PostgreSQL, Storage, Row Level Security, `SECURITY DEFINER` RPC), Leaflet + OpenStreetMap harita katmanı ve manifest + service worker tabanlı PWA kabuğundan oluşur. Mağaza yayını gerekmez; uygulama tarayıcıdan ana ekrana eklenir.

**Kapsam sınırları (bilinçli kararlar):**

| Konu | Durum |
|---|---|
| Yapay zeka, makine öğrenmesi modeli, görüntü işleme | Kapsam dışı. Eşleştirme ve doğrulama kural tabanlıdır. |
| Canlı kupon / ortak firma API'si | Kapsam dışı. Kuponlar stoklu, simüle bir havuzdan verilir. |
| Sürekli arka plan konum takibi | Kapsam dışı. Konum yalnızca uygulama açıkken ve kullanıcı butona bastığında ölçülür. |
| Plaka / yüz otomatik bulanıklaştırma | Kapsam dışı. Operasyonel önlemlerle sınırlandırılmıştır (Bölüm 5.7). |
| Yerel Android / iOS uygulaması | Kapsam dışı. Dağıtım PWA ile yapılır. |

Yapay zeka bileşeninin dışarıda bırakılması bir eksiklik değil, veri bağımlılığından kaynaklanan bir sıralama kararıdır: Öğrenen bir model, etiketlenmiş gerçek kullanım verisi gerektirir. Bu proje, o verinin güvenilir biçimde üretileceği altyapıyı (ilan yaşam döngüsü, doğrulanmış varış kaydı, bildirim kaydı) kurar. Model katmanı için gereken veri koşulları Bölüm 7'de belirtilmiştir.

---

## 2. Problem Tanımı

Mevcut navigasyon uygulamaları ve otopark uygulamaları iki varsayıma dayanır: park alanı önceden tanımlı bir noktadır (kapalı/açık otopark, işaretli cadde parkı) ve alanın doluluğu bir sensörle ya da işletmeci kaydıyla bilinir. Sokak aralarında oluşan anlık boşluklar bu varsayımların dışında kalır:

1. **Sabit envanter yoktur.** İki araç arasındaki boşluk, yalnızca birkaç dakika var olan bir durumdur. Harita sağlayıcıları bu boşlukları envanter olarak tutmaz.
2. **Sensör altyapısı yoktur.** Cadde parkında doluluk ölçen donanım, ancak seçili belediye pilotlarında bulunur ve bölgesel kapsamdadır.
3. **Boşluğu en iyi gören kişi sürücü değildir.** Yaya, sürücünün giremediği sokaktaki boşluğu görür. Ancak bu bilgiyi paylaşmak için hiçbir teşviki yoktur.
4. **Boşluğun uygunluğu araca bağlıdır.** Bir boşluk, bir hatchback için yeterliyken geniş bir SUV veya ticari araç için yetersiz olabilir. Araç sınıfını dikkate almayan bir liste, sürücüyü sığmayacak yere yönlendirir.

Çalışmanın problem tanımı şudur: *Sensör altyapısı olmadan, kısa ömürlü sokak boşluklarını yayaların beyanıyla toplamak, araç sınıfına göre filtreleyip sürücüye mesafe sırasıyla sunmak ve beyanın doğruluğunu mümkün olduğunca ölçülebilir olaylara (varış onayı) bağlamak.*

---

## 3. Hedef Kitle ve Kullanım Senaryoları

### 3.1 Paylaşan yaya
Yürürken boş bir yer görür. Uygulamayı açar ve kilitli sırayı izler:

1. Yere sığabilecek araç sınıflarını seçer (`Binek`, `Sedan`, `SUV`, `Ticari`; isteğe bağlı "kapı açma payı var").
2. Uzunluk bandını seçer: `4,0–4,5 m`, `4,5–5,2 m` veya `5,2 m+`.
3. Tahmini dolma süresini seçer: `10`, `20`, `30` veya `45+ dk`.
4. Ancak bundan sonra fotoğraf yükler; GPS konumu alınır; haritadaki pini sürükleyerek düzeltir.
5. İlan `ACIK` durumunda yayınlanır. Bu aşamada jeton verilmez.

### 3.2 Park yeri arayan sürücü
Profilinde araç sınıfını (ve gerekiyorsa kapı açma payı tercihini) kaydeder. "En yakın park yerini bul" dediğinde yalnızca kendi sınıfına uygun, süresi dolmamış ilanları mesafe sırasıyla görür. Bir ilanı seçince `YOLDA` durumuna geçer, 10 dakikalık kilit başlar. Yerine vardığında "Vardım" butonuna basar; ölçülen konum ilana en fazla 30 m uzaktaysa işlem onaylanır, paylaşana 2, sürücüye 1 jeton yazılır.

### 3.3 Değerlendirici / demo akışı
Sunumda gerçek sokakta iki cihazla test yapmak zordur. Bu nedenle `VITE_DEMO_MODE` bayrağı ile varış mesafe kontrolü demo için gevşetilir. Değerlendirici şu akışı tek oturumda görebilir: iki hesapla giriş → paylaşım → eşleşme listesi → `YOLDA` kilidi → varış onayı → ledger kayıtları → ödül harcama. Demo modunda üretilen jeton kayıtları gerçek saha verisi sayılmaz (Bölüm 6).

---

## 4. Çözüm Mimarisi

### 4.1 Bileşen şeması

```
┌──────────────────────────────────────────────────────────┐
│ İSTEMCİ: PWA (React + TypeScript + Vite + Tailwind CSS)  │
│  ├─ Harita: Leaflet  ── karo istekleri ──▶ OpenStreetMap │
│  ├─ Geolocation API (yalnızca uygulama açıkken)          │
│  ├─ Paylaşım sihirbazı (kilitli adım sırası)             │
│  └─ Service worker + manifest (kurulabilirlik, önbellek) │
└───────────────────────────┬──────────────────────────────┘
                            │ HTTPS (supabase-js, JWT)
┌───────────────────────────▼──────────────────────────────┐
│ SUPABASE                                                 │
│  ├─ Auth: kullanıcı kimliği (auth.uid())                 │
│  ├─ PostgreSQL + RLS: tablolar, kısıtlar, tetikleyiciler │
│  ├─ RPC (SECURITY DEFINER): durum geçişleri, jeton yazımı│
│  │    claim · confirm_arrival · cancel · report · redeem │
│  └─ Storage: ilan fotoğrafları (politika ile korumalı)   │
└──────────────────────────────────────────────────────────┘
```

**Temel ilke:** İstemci, jeton ve durum alanlarına doğrudan yazamaz. Bütün durum geçişleri ve defter kayıtları RPC içinde, tek transaction'da yapılır. `SECURITY DEFINER` fonksiyonlar kimliği `auth.uid()` ile alır; arayüzdeki bir buton gizlenmiş olsa bile kuralın sunucuda zorlanması bu sayede sağlanır.

### 4.2 Veri modeli

Alan adları tasarım düzeyindedir; uzun DDL dökümü yerine alan ve kısıtlar özetlenmiştir.

**`profiles`**

| Alan | Açıklama / kısıt |
|---|---|
| `id` | `auth.users.id` ile birebir, PK |
| `display_name` | görünen ad |
| `vehicle_class` | enum: `Binek`, `Sedan`, `SUV`, `Ticari` |
| `needs_door_clearance` | boolean, varsayılan `false` |
| `created_at` | zaman damgası |

**`parking_spots`**

| Alan | Açıklama / kısıt |
|---|---|
| `id` | PK |
| `owner_id` | FK → `profiles.id` (paylaşan) |
| `lat`, `lng` | pin konumu (sürüklenerek düzeltilmiş hali) |
| `photo_path` | Storage nesne yolu |
| `fits_classes` | araç sınıfı dizisi; `CHECK` ile boş olamaz |
| `length_band` | enum: `4,0–4,5`, `4,5–5,2`, `5,2+` |
| `door_clearance` | boolean; kapı açma payı var mı |
| `est_minutes` | `10`, `20`, `30`, `45+` seçeneklerinden biri |
| `status` | `ACIK`, `YOLDA`, `TAMAMLANDI`, `IPTAL`, `SURESI_DOLDU` |
| `expires_at` | oluşturma anı + seçilen süre; `45+` için sabit bir üst sınır uygulanır |
| `claimed_by`, `claimed_until` | `YOLDA` iken sürücü ve kilit bitişi (10 dk) |
| `created_at`, `completed_at` | yaşam döngüsü zamanları |

**`token_ledger`** (yalnızca eklenir; güncelleme/silme yok)

| Alan | Açıklama / kısıt |
|---|---|
| `id` | PK |
| `user_id` | FK → `profiles.id` |
| `spot_id` | FK → `parking_spots.id` (ödül harcamasında boş olabilir) |
| `amount` | tamsayı; kazanımda pozitif, harcamada negatif |
| `reason` | `PAYLASAN_ODUL`, `SURUCU_ODUL`, `ODUL_HARCAMA` |
| `created_at` | zaman damgası |
| **Unique** | `(spot_id, user_id, reason)`: aynı ilan için aynı kişiye aynı nedenle ikinci kayıt yazılamaz |

Bakiye sütunu **tutulmaz**; bakiye `SUM(amount) WHERE user_id = ?` ile hesaplanır. Gerekçe: tek doğruluk kaynağı defterdir, bakiye ile defter arasında sapma oluşamaz, her jeton hareketi denetlenebilir. Maliyeti, okuma sırasında toplama yapılmasıdır. Bu ölçekte `user_id` üzerindeki indeks yeterlidir; ölçek büyürse materialized view eklenebilir.

**`spot_reports`**

| Alan | Açıklama / kısıt |
|---|---|
| `id` | PK |
| `spot_id`, `reporter_id` | FK'ler |
| `reason` | bildirim nedeni (alakasız fotoğraf, yer dolu, kişisel veri vb.) |
| `created_at` | zaman damgası |
| **Unique** | `(spot_id, reporter_id)`: bir kullanıcı bir ilanı bir kez bildirebilir |

**`rewards`**

| Alan | Açıklama / kısıt |
|---|---|
| `id` | PK |
| `brand` | `Akaryakıt`, `Yemeksepeti`, `Spotify (1 ay)` |
| `cost_tokens` | ödül bedeli (jeton) |
| `stock` | `CHECK (stock >= 0)` |
| `active` | boolean |

**`reward_redemptions`**

| Alan | Açıklama / kısıt |
|---|---|
| `id` | PK |
| `user_id`, `reward_id` | FK'ler |
| `token_cost` | harcama anındaki bedel (sonradan fiyat değişse de kayıt sabit kalır) |
| `coupon_code` | simüle kupon kodu |
| `created_at` | zaman damgası |

Kupon kodları gerçek bir ortak firma sisteminden alınmaz; havuz projenin kendi tablosunda tutulan demo verisidir.

### 4.3 Durum makinesi geçiş tablosu

| # | Geçiş | Tetikleyen | Koşul | Yan etki |
|---|---|---|---|---|
| 1 | — → `ACIK` | Paylaşan | Sihirbaz adımları tamam, fotoğraf + GPS var | Jeton yazılmaz |
| 2 | `ACIK` → `YOLDA` | Sürücü (`claim`) | `status = ACIK`, `expires_at > now()`, sürücü ≠ paylaşan, sınıf uyumlu | `claimed_by`, `claimed_until = now() + 10 dk` |
| 3 | `YOLDA` → `ACIK` | Süre (kilit bitişi) | `claimed_until < now()` ve onay yok | Kilit temizlenir; ilan tekrar listelenir |
| 4 | `YOLDA` → `TAMAMLANDI` | Sürücü (`confirm_arrival`) | Çağıran = `claimed_by`, kilit geçerli, mesafe ≤ 30 m (demo modunda gevşetilmiş) | Aynı transaction'da paylaşana +2, sürücüye +1 |
| 5 | `YOLDA` → `IPTAL` | Sürücü | Çağıran = `claimed_by` | Jeton yazılmaz |
| 6 | `ACIK` → `IPTAL` | Paylaşan | Çağıran = `owner_id` | Jeton yazılmaz |
| 7 | `ACIK` → `IPTAL` | Sistem (`report`) | 2 farklı kullanıcıdan bildirim | Jeton yazılmaz |
| 8 | `ACIK` / `YOLDA` → `SURESI_DOLDU` | Süre | `expires_at <= now()` | Jeton yazılmaz |

`TAMAMLANDI`, `IPTAL` ve `SURESI_DOLDU` terminal durumlardır. Süresi dolmuş kilitler ve ilanlar, RPC'ler ve liste sorgusu çalıştığında değerlendirilir; sunucuda ayrı bir arka plan işçisi varsayılmaz.

### 4.4 Eşleştirme kuralı ve sıralama

Aday kümesi şu koşullarla belirlenir:

1. `durum = ACIK`
2. `expires_at > now()`
3. Sürücünün araç sınıfı `fits_classes` içinde
4. Sürücü "kapı açma payı şart" tercihini işaretlediyse `door_clearance = true`

Sıralama: Haversine mesafesi artan. İstisna: kalan süresi 5 dakikadan az olan ilanlar, mesafeden bağımsız olarak listenin altına alınır. Gerekçe: Sürücü 4 dakika içinde dolacak yakın bir ilana yönlendirilirse varıştan önce ilanın kaybolma olasılığı yüksektir.

### 4.5 Kural tabanlı eşleştirme neden yapay zekadan önce gelir

| Ölçüt | Kural tabanlı eşleştirme (bu çalışma) | Öğrenen model |
|---|---|---|
| Veri gereksinimi | Yok. İlk kullanıcıdan itibaren çalışır. | Etiketli, yeterli çeşitlilikte geçmiş veri gerekir. Bu veri henüz yoktur. |
| Girdi boyutu | 4 koşul + mesafe + kalan süre | Bu boyutta model, kuralın yaptığını daha karmaşık biçimde tekrarlar. |
| Açıklanabilirlik | Bir ilanın neden listelendiği/listelenmediği koşullardan okunur. | Karar gerekçesi çıkarımla sınırlıdır. |
| Hata ayıklama | Deterministik; aynı girdi aynı çıktıyı verir. | Kayma ve veri dağılımı kaynaklı hatalar ayrı izleme ister. |
| Test edilebilirlik | Birim testi ile her koşul ayrı doğrulanır. | Doğruluk, ayrı değerlendirme kümesi ile ölçülür. |
| Maliyet / gecikme | Tek SQL sorgusu | Çıkarım altyapısı ve eğitim maliyeti |
| Hedef değişken | Gerekmez. | Öğrenilecek çıktı (ör. gerçek dolma süresi) önce toplanmalıdır. |

Sonuç: Bu problemde, kullanıcının vermediği hiçbir bilgiyi çıkarsamaya gerek yoktur; girdiler zaten beyan edilmiştir. Öğrenen bir model, ancak "beyan edilen süre ile gerçekleşen süre arasındaki fark" gibi bir hedef değişken biriktikten sonra kural tabanlı çözümü aşabilir. Kural tabanlı sürüm, bu karşılaştırma için taban çizgisi (baseline) olarak da kullanılacaktır.

---

## 5. Kritik Tasarım Kararları ve Eksikler

Her başlık "risk → alınan önlem → hâlâ açık kalan sınır" düzenindedir.

### 5.1 Yarış durumu: aynı boşluğa üç sürücünün gitmesi
- **Risk:** Üç sürücü aynı anda aynı ilanı seçer; üçü de yönlendirilir, ikisi boşuna gider.
- **Önlem:** `claim` RPC'si, koşullu tek bir güncelleme yapar (`UPDATE ... WHERE id = ? AND status = 'ACIK' AND expires_at > now()`). PostgreSQL satır kilidi nedeniyle yalnızca bir istek satırı günceller; diğerleri sıfır satır etkiler ve "ilan artık müsait değil" yanıtı alır. Kilit 10 dakika sürer; sürücü varmazsa ilan `ACIK`'a döner.
- **Açık kalan sınır:** Kilit, yalnızca uygulama içindeki sürücüleri bağlar. Uygulamayı kullanmayan bir aracın boşluğu doldurması engellenemez. Ayrıca bir sürücü ilanı kilitleyip varmayarak 10 dakika boyunca başkalarını dışarıda tutabilir; tekrarlayan kötüye kullanımı sınırlayan bir mekanizma bu sürümde yoktur.

### 5.2 Paylaşım anında jeton vermenin doğuracağı çöp veri
- **Risk:** Paylaşımda jeton verilirse kullanıcı, jeton kazanmak için gerçek olmayan veya tekrarlı ilan üretir. Bu hem veri kalitesini hem de ileride model eğitimi için kullanılacak veriyi bozar.
- **Önlem:** Paylaşımda jeton verilmez. Jeton yalnızca `TAMAMLANDI` geçişinde, bağımsız bir ikinci tarafın (sürücü) varış onayıyla yazılır. Paylaşan 2, sürücü 1 alır; ilan başına jeton üretimi yalnızca doğrulanmış bir olayın sonucudur.
- **Açık kalan sınır:** Hiç sürücüsü olmayan ilanlar için paylaşan hiçbir şey kazanmaz. Bu, arz tarafının teşvikini zayıflatır ve başlangıçta (az sürücü varken) paylaşımı azaltabilir. Bu bilinçli bir ödünleşimdir; veri kalitesi, paylaşım hacmine tercih edilmiştir.

### 5.3 Çift jeton ve iki hesapla kendi kendine jeton kasma
- **Risk:** (a) Aynı varış onayı iki kez gönderilerek çift jeton alınması, (b) bir kişinin iki hesap açıp biriyle paylaşıp diğeriyle "park etmesi".
- **Önlem:**
  - `token_ledger` üzerindeki `UNIQUE (spot_id, user_id, reason)` kısıtı, aynı ilan için ikinci ödül kaydını veritabanı seviyesinde reddeder.
  - `confirm_arrival` terminal duruma geçişle jeton yazımını tek transaction'da yapar; ikinci çağrı durum koşulundan dolayı başarısız olur.
  - Sürücü, kendi ilanını `claim` edemez.
  - **24 saat kuralı:** Aynı (paylaşan, sürücü) çifti arasında 24 saat içinde yalnızca bir ödüllü `TAMAMLANDI` sayılır.
- **Açık kalan sınır:** Kural, aynı çift için günlük kazancı sınırlar; ancak bir kişi birden fazla hesap açarsa farklı çiftler oluşturabilir. E-posta tabanlı kimlik doğrulama, bir kişi–bir hesap garantisi vermez. Telefon doğrulaması veya cihaz kanıtı bu sürümde yoktur.

### 5.4 Metre sürgüsü yerine uzunluk bandı ve tek tip araç sınıfı
- **Risk:** Yaya, bir boşluğun uzunluğunu santimetre hassasiyetinde bilemez. Serbest metre girişi sahte bir hassasiyet üretir ve kullanıcı arasında tutarsız veri doğurur. Ayrıca `Hatchback` gibi ayrı sınıflar, yayanın seçim yükünü artırır ve sınıflar arası farkı belirsizleştirir.
- **Önlem:** Uzunluk üç banda ayrılmıştır (`4,0–4,5`, `4,5–5,2`, `5,2+ m`). Araç sınıfları dört tiptir: `Binek`, `Sedan`, `SUV`, `Ticari`. Kapı açma payı ayrı, isteğe bağlı bir ikili tercihtir; uzunlukla karıştırılmaz.
- **Açık kalan sınır:** Sınıf seçimi ve uzunluk bandı, birbirinden bağımsız beyanlardır; ikisi arasında tutarlılık denetimi bulunmaz. Bant sınırında kalan boşluklar yanlış sınıflandırılabilir. Bu belirsizlik, sürücünün varışta karşılaştığı bir "sığmadı" durumuyla ancak sonradan ortaya çıkar.

### 5.5 Şehir içi GPS sapması ve PWA arka plan konum kısıtı
- **Risk:** Yüksek binalı sokaklarda GPS konumu onlarca metre sapabilir. Eşik (30 m) hem yanlış reddetmeye hem yanlış kabule yol açabilir. Ayrıca PWA'lar tarayıcı kısıtları nedeniyle arka planda sürekli konum takibi yapamaz.
- **Önlem:**
  - Paylaşımda pin sürüklenebilir; yaya, GPS'in yanlış yerleştirdiği noktayı elle düzeltir.
  - Varış, sürekli takiple değil, uygulama açıkken ve kullanıcı butona basınca yapılan tek ölçümle değerlendirilir (≤ 30 m).
  - Sunum için `VITE_DEMO_MODE` bayrağı ile mesafe kontrolü gevşetilir.
- **Açık kalan sınır:** Tek ölçüm, anlık sapmaya duyarlıdır. İstemcinin bildirdiği koordinat sunucuda bağımsız olarak doğrulanamaz; tarayıcı geliştirici araçlarıyla konum taklit edilebilir. `VITE_DEMO_MODE` istemci tarafı bir yapılandırmadır ve bir güvenlik sınırı sayılamaz; üretim dağıtımında kapalı olması operasyonel bir zorunluluktur. Sürücünün gidip gitmediğinin kesintisiz izlenmesi bu mimaride mümkün değildir.

### 5.6 Alakasız fotoğraf moderasyonu (yapay zeka olmadan)
- **Risk:** Boş yer içermeyen, alakasız veya uygunsuz bir fotoğraf yüklenebilir.
- **Önlem:** İçerik analizi yapılmaz. Bunun yerine `spot_reports` ile topluluk bildirimi kullanılır: **2 farklı kullanıcıdan** bildirim alan ilan `IPTAL` olur ve listeden kalkar. `UNIQUE (spot_id, reporter_id)` kısıtı, tek kişinin tekrar bildirimle ilanı düşürmesini engeller. İptal olan ilanda jeton yazılmaz.
- **Açık kalan sınır:** Alakasız bir ilan, iki bildirim gelene kadar yayında kalır. İki kötü niyetli kullanıcı, meşru ilanları birlikte düşürebilir. Yinelenen ihlal eden hesapların incelenmesi elle ve operasyonel olarak yapılmak zorundadır; otomatik bir ceza mekanizması yoktur.

### 5.7 KVKK: plaka, yüz ve konum verisi
- **Risk:** Park yeri fotoğrafları, kadrajdaki araçların plakalarını ve yoldan geçenlerin yüzlerini içerebilir. Konum verisi, kişiye bağlanabilir kişisel veridir.
- **Önlem:** Otomatik bulanıklaştırma yoktur (kapsam dışı). Operasyonel önlemler: yükleme ekranında plaka ve yüz içermeyen kadraj talimatı, kişisel veri nedeniyle bildirim seçeneği, fotoğraflara Storage politikalarıyla erişim kısıtı, konumun yalnızca uygulama açıkken ve kullanıcı eylemiyle alınması.
- **Açık kalan sınır:** Plaka/yüz içeren bir fotoğraf, bildirilene kadar yayında kalabilir. Aydınlatma metni, açık rıza akışı, saklama süresi ve silme politikası gerçek bir yayın için hukuki olarak tamamlanmalıdır; bu çalışma tam KVKK uyumluluğu iddiasında bulunmaz.

### 5.8 Kupon ekonomisi ve birim maliyet
- **Risk:** Her `TAMAMLANDI` ilan sisteme toplam **3 jeton** üretir (+2 paylaşan, +1 sürücü). Bir ödülün bedeli `T` jeton ise, bir ödül yaklaşık `T / 3` başarılı park eylemiyle karşılanır. Kuponun gerçek TL maliyeti, bu `T / 3` eylemin ortak firmaya (veya projeyi finanse edene) sağladığı değerden yüksekse sistem sürdürülemez.
- **Önlem:** Ödüller stoklu havuzdan verilir (`stock >= 0`, stoktan düşme RPC içinde koşullu güncellemeyle yapılır); toplam dışarı akan değer stokla sınırlıdır. `cost_tokens` değeri koddan bağımsız, veri olarak ayarlanabilir. Harcama sırasında bakiye kontrolü ile defter yazımı aynı transaction içinde yapılır; eşzamanlı çift harcamayı önlemek için kullanıcı satırı kilitlenir.
- **Açık kalan sınır:** Jeton üretimi sınırsızdır; harcama yolları (ödüller) ise stokla sınırlıdır. Stok tükendiğinde jeton birikir ve değeri belirsizleşir. Sürdürülebilirlik koşulu şu eşitsizlikle ifade edilir: `kupon_maliyeti_TL ≤ (T / 3) × park_başına_karşılanan_değer_TL`. Sağ taraf bu çalışmada ölçülmemiştir; gerçek ortaklık anlaşması, fiyat ve kullanım verisi olmadan eşitsizliğin sağlandığı kanıtlanamaz. Kuponlar canlı değildir; ekonomik model bir hipotez olarak sunulmuştur.

---

## 6. Kazanımlar

### 6.1 Teknik kazanımlar
- İstemcinin durum ve jeton alanlarına yazamadığı, kuralları sunucuda zorlayan RLS + `SECURITY DEFINER` RPC mimarisi.
- Yarış durumunu uygulama kodu yerine koşullu güncelleme ve satır kilidiyle çözen atomik durum geçişleri.
- Bakiye sütunu yerine yalnızca eklenen defter ve `SUM` ile tutarlı bakiye modeli; `UNIQUE` kısıtıyla veritabanı seviyesinde çift kayıt engeli.
- Mağazasız dağıtım: manifest ve service worker ile kurulabilir PWA.
- Kilitli adım sırasıyla (sınıf → bant → süre → fotoğraf/GPS) yapılandırılmış ve karşılaştırılabilir ilan verisi.

### 6.2 Ürün ve operasyon kazanımları
- Araç sınıfına göre filtrelenmiş liste; sığmayacak ilanlara yönlendirme sorununun azaltılması.
- Teşvik ile doğrulama arasında bağ: jeton yalnızca doğrulanmış varışta üretilir.
- Moderasyonun topluluk bildirimiyle, yapay zeka gerektirmeden başlatılabilmesi.
- Değerlendirici için tek oturumda izlenebilir uçtan uca demo akışı.

### 6.3 Ölçülebilir başarı metrikleri
Bu bölümde sayısal hedef verilmemiştir; hedefler, ilk saha verisi toplandıktan sonra belirlenmelidir. Aşağıda her metriğin nasıl ölçüleceği yazılıdır.

| Metrik | Nasıl ölçülür |
|---|---|
| Eşleşme tamamlama oranı | `TAMAMLANDI` ilan sayısı / `YOLDA` durumuna geçmiş ilan sayısı |
| İlk talep süresi | `ACIK` oluşma anı ile ilk `YOLDA` geçişi arasındaki sürenin medyanı |
| İlan yaşam ömrü | `created_at` ile `completed_at` / `expires_at` farkı; durum bazında dağılım |
| Dolma süresi beyan hatası | Beyan edilen süre (`est_minutes`) ile ilanın fiilen kapandığı sürenin farkı (yalnızca doğrulanmış kapanışlarda) |
| Yarış testi | N adet eşzamanlı `claim` isteği gönderilir; başarılı istek sayısının tam 1 olduğu doğrulanır |
| Çift jeton engeli | Aynı ilan için `confirm_arrival` ikinci kez çağrılır; ikinci defter yazımının reddedildiği doğrulanır |
| Defter tutarlılığı | `TAMAMLANDI` olmayan her ilan için defter toplamı 0, `TAMAMLANDI` olan her ilan için 3 olmalıdır (SQL doğrulama sorgusu) |
| Moderasyon oranı | Bildirimle `IPTAL` olan ilan sayısı / toplam ilan sayısı |
| Konum ölçüm sapması | Sahada, bilinen bir noktada ölçülen mesafe ile gerçek mesafenin karşılaştırılması; kentsel ve açık alan ayrı raporlanır |
| Ödül stok tutarlılığı | `reward_redemptions` kayıt sayısının başlangıç stokunu aşmadığı; jeton harcamalarının defterle eşleştiği |

Demo modunda üretilen kayıtlar, `VITE_DEMO_MODE` etkinken oluştuğu için bu metrik hesaplarından ayrı tutulmalıdır.

---

## 7. Kısıtlar, Tehditler ve Sonraki Sürüm Yol Haritası

### 7.1 Kısıtlar
- **Arka plan konumu yok:** PWA mimarisi gereği varış doğrulaması yalnızca uygulama açıkken ve butonla yapılır.
- **Beyana dayalı veri:** Araç sınıfı, uzunluk bandı ve süre kullanıcı beyanıdır; sistem bunları bağımsız olarak doğrulamaz.
- **Harita karoları:** OpenStreetMap'in genel karo sunucuları yoğun üretim kullanımı için tasarlanmamıştır; ölçeklenmede ayrı bir karo sağlayıcısı gerekir.
- **Soğuk başlangıç:** Sistem, yeterli sayıda paylaşan ve sürücü olmadan değer üretmez; yoğunluk bağımlılığı vardır.
- **Altyapı limitleri:** Fotoğraf depolama ve veritabanı kapasitesi, kullanılan Supabase planının sınırlarıyla bağlıdır.
- **Simüle ödüller:** Kuponlar canlı ortak entegrasyonu değildir.

### 7.2 Tehditler
- Konum taklidi (istemci tarafı koordinat güvenilmezliği).
- Çoklu hesapla jeton kasma.
- Kötü niyetli toplu bildirim ile meşru ilanların düşürülmesi.
- Fotoğraflar üzerinden kişisel veri ifşası.
- Ödül değeri ile üretilen jeton arasındaki dengesizliğin jeton değerini aşındırması.

### 7.3 Sonraki sürüm yol haritası

Yapay zeka bileşenleri, ancak aşağıdaki veri koşulları sağlandıktan sonra eklenmelidir. Her aşamada kural tabanlı sürüm, karşılaştırma tabanı olarak korunur; yeni bir model, ayrılmış bir değerlendirme kümesinde taban çizgisini geçemiyorsa devreye alınmaz.

| Aşama | Eklenecek bileşen | Önkoşul veri | Gerekçe |
|---|---|---|---|
| 1 | Ölçüm ve telemetri paneli | Bölüm 6.3 metriklerinin kalıcı kaydı | Sonraki kararların kanıta dayanması |
| 2 | Dolma süresi tahmini (regresyon veya sağkalım modeli) | Doğrulanmış kapanışlı ilanlar; saat, haftanın günü ve bölge hücresi başına yeterli gözlem. Minimum sayı, çevrimdışı değerlendirmeyle belirlenir. | Beyan edilen süre ile gerçekleşen süre arasındaki hata, tahmin hedefidir; bu veri yoksa model eğitilemez. |
| 3 | Fotoğraf sınıflandırma (boş/dolu, alakasız içerik) ve plaka/yüz bulanıklaştırma | `spot_reports` kayıtları ve moderatör kararlarından türetilmiş etiketli fotoğraflar | Mevcut bildirimler, etiket kaynağı olarak kullanılabilir; etiketsiz görüntü modeli güvenilir değildir. |
| 4 | Sahtecilik tespiti | Birikmiş defter, çift ve konum geçmişi | Jeton kasma örüntüleri ancak yeterli işlem geçmişinde ayırt edilebilir. |
| 5 | Canlı kupon entegrasyonu | Ortak firma anlaşması ve ölçülmüş birim ekonomi (Bölüm 5.8) | Ekonomik sürdürülebilirlik doğrulanmadan canlı entegrasyon risklidir. |
| 6 | Arka plan konum takibi | Yerel kabuk (ör. Capacitor) veya yerel uygulama kararı | PWA kısıtı bu yolla aşılabilir; ancak mağaza yayını ve ek izin yükü doğurur. |

---

*Bu belge, projenin kapsam sınırlarını belirtir; "kapsam dışı" işaretli hiçbir özellik uygulanmış gibi sunulmamıştır.*
