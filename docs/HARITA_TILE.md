# Harita tile kararı

## Politika

`https://tile.openstreetmap.org` OSMF karo kullanım politikasına tabidir: atıf zorunlu, toplu indirme ve çevrimdışı paket yasak, yoğun / ticari trafik için uygun değildir.

Kaynak: https://operations.osmfoundation.org/policies/tiles

Uygulama kuralları (kodda):

- Tile adresi `VITE_TILE_URL`; boşsa OSM varsayılanı.
- Atıf: «© OpenStreetMap».
- Service worker OSM / Carto tile ve canlı ilanı önbelleğe almaz; ön indirme yok.

## Karar

| Ortam | Sağlayıcı |
|-------|-----------|
| Yerel/demo | OSM varsayılanı yeterli (düşük trafik, atıf görünür). |
| Yüksek trafik / üretim | OSM halka açık sunucusu kullanılmaz. `VITE_TILE_URL` ücretli veya kendi barındırılan şablona alınır (ör. MapTiler, Stadia, kendi tile sunucusu). CSP `img-src` aynı host ile güncellenir (`docs/csp-headers.ornek.md`). |

Sağlayıcı anahtarı istemciye konursa yalnızca tile şablonunda kısıtlı (domain kısıtlı) anahtar kullanılır; secret anahtar `VITE_` ile taşınmaz.
