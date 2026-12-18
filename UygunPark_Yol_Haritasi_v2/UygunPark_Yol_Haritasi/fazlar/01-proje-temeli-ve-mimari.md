# Faz 1 — Proje temeli ve mimari

## TODO
- [x] Git deposunu oluştur; `.gitignore` içine `.env*`, build çıktıları ve yerel sırları ekle.
- [x] Vite + React + TypeScript projesini kur.
- [x] Tailwind CSS ve temel tasarım token'larını tanımla.
- [x] ESLint, formatter ve TypeScript strict ayarlarını yapılandır.
- [x] Klasör yapısını kur: `app`, `components`, `features`, `lib`, `services`, `types`, `hooks`.
- [x] Ortam değişkenleri için `.env.example` oluştur; gerçek değer ekleme.
- [x] Supabase istemcisini tek noktadan, yalnızca publishable key (`sb_publishable_...`) ile yapılandır.
- [x] Uygulama hata sınırı ve temel route yapısını kur.
- [x] README, AGENTS, `docs/` ve Cursor kurallarını projeye ekle.

## Eklenen maddeler
- [x] `npm run check` betiği: lint + typecheck + Vitest + build. Testler ilk fazdan başlar.
- [x] Node sürümünü sabitle (`.nvmrc`); `package-lock.json` üretildi (commit atılmadı).
- [x] Girdi ve ortam değişkeni doğrulaması için şema kütüphanesi (ör. Zod).
- [x] CI: yerel/demo olduğu için GitHub Actions eklenmedi. Doğrulama `npm run check`.
- [x] Geliştirme ve üretim için ayrı Supabase projeleri. (N/A — yerel/demo)
- [x] Paketteki `.cursorignore`, `.gitignore`, `.env.example` dosyalarını proje köküne taşı.

## Kabul kriterleri
- [x] Temiz kurulumda uygulama açılıyor.
- [x] `npm run build` ve lint/typecheck başarılı.
- [x] Gizli anahtar Git geçmişinde yok.
