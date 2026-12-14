# İnceleme raporu — 14 Aralık 2026

Yol haritası doküman olarak incelendi; henüz uygulama kodu olmadığından build/test çalıştırılmadı.

## Güçlü yönler
Fazlara bölünmüş yapı, kabul kriterleri, RLS/RPC yaklaşımı, ledger tabanlı jeton, açık konum ilkesi.

## Düzeltilenler
| Sorun | Düzeltme |
|---|---|
| Üç kural da `alwaysApply: true` (her istekte token) | Biri sürekli, ikisi dosya desenine bağlı |
| AGENTS.md ve kurallar birbirini tekrar ediyordu | AGENTS.md kısaltıldı |
| Her görevde README okutuluyordu | Kısa `docs/DURUM.md` |
| `anon` / `service_role` anahtarları | Publishable / secret anahtarlar (eskiler 2026 sonunda kaldırılıyor) |
| Tablo izinleri (GRANT) yoktu | Her migration'da açık GRANT |
| Testler sona bırakılmıştı | Faz 1'den itibaren `npm run check` |

## Eklenen başlıklar
Hukuk/KVKK (Faz 0), yönetim ve moderasyon (7b), yayın sonrası (11), her faza "Eklenen maddeler", `.cursorignore`, `.gitignore`, `.env.example`, ürün kararları ve Cursor rehberi.

## En önemli riskler
1. Kamuya açık park yeri için "kilit" garanti veremez; hukuki görüş alın.
2. Tarayıcı GPS'i taklit edilebilir; jeton istismarı tamamen önlenemez, sınırlanır.
3. Markalı kuponlar izin gerektirebilir.
4. `tile.openstreetmap.org` yoğun kullanım ve offline ön indirme için uygun değildir.

## Kaynaklar
- https://cursor.com/docs/rules
- https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys
- https://supabase.com/changelog
- https://operations.osmfoundation.org/policies/tiles
- https://www.kvkk.gov.tr/Icerik/7929/Standart-Sozlesmeler
