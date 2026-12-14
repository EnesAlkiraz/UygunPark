# AGENTS.md — UygunPark

Kurallar `.cursor/rules/` altındadır; burada tekrar edilmez.

- Yığın: React, TypeScript (strict), Vite, Tailwind, Supabase (Auth, PostgreSQL, Storage, RLS, RPC), Leaflet, PWA.
- Klasörler: `src/{app,components,features,lib,services,types,hooks}`, `supabase/migrations`, `supabase/tests`.
- Komutlar (Faz 1'de tanımlanır): `npm run dev`, `npm run check`, `npm run db:test`.
- Güncel durum: `docs/DURUM.md`. Ürün kararları: `docs/URUN.md`. Aktif iş: ilgili `fazlar/` dosyası.
- İş kuralı istemcide değil veritabanı/RPC katmanında zorlanır.
- `any` kullanma; girdileri şema ile doğrula; çift tıklama ve yarış koşullarını ele al.
- Görev sonu raporu: değişen dosyalar, güvenlik/veri etkisi, test ve build sonucu.
