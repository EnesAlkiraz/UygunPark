# Faz 1 — Proje temeli ve mimari

## TODO
- [ ] Git deposunu oluştur; `.gitignore` içine `.env*`, build çıktıları ve yerel sırları ekle.
- [ ] Vite + React + TypeScript projesini kur.
- [ ] Tailwind CSS ve temel tasarım token'larını tanımla.
- [ ] ESLint, formatter ve TypeScript strict ayarlarını yapılandır.
- [ ] Klasör yapısını kur: `app`, `components`, `features`, `lib`, `services`, `types`, `hooks`.
- [ ] Ortam değişkenleri için `.env.example` oluştur; gerçek değer ekleme.
- [ ] Supabase istemcisini tek noktadan, yalnızca publishable key (`sb_publishable_...`) ile yapılandır.
- [ ] Uygulama hata sınırı ve temel route yapısını kur.
- [ ] README, AGENTS, `docs/` ve Cursor kurallarını projeye ekle.

## Eklenen maddeler
- [ ] `npm run check` betiği: lint + typecheck + Vitest + build. Testler ilk fazdan başlar.
- [ ] Node sürümünü sabitle (`.nvmrc`), lockfile commit et.
- [ ] Girdi ve ortam değişkeni doğrulaması için şema kütüphanesi (ör. Zod).
- [ ] CI (ör. GitHub Actions): `npm run check` ve gizli anahtar taraması.
- [ ] Geliştirme ve üretim için ayrı Supabase projeleri.
- [ ] Paketteki `.cursorignore`, `.gitignore`, `.env.example` dosyalarını proje köküne taşı.

## Kabul kriterleri
- [ ] Temiz kurulumda uygulama açılıyor.
- [ ] `npm run build` ve lint/typecheck başarılı.
- [ ] Gizli anahtar Git geçmişinde yok.
