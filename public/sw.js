/* UygunPark — yalnızca uygulama kabuğu; hassas / canlı / tile verisi önbelleğe alınmaz. */
const CACHE_VERSION = 7
const SHELL_CACHE = `uygunpark-shell-v${CACHE_VERSION}`

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/apple-touch-icon.png',
]

const NEVER_CACHE = [
  /supabase\.co/i,
  /supabase\.in/i,
  /openstreetmap\.org/i,
  /tile\.openstreetmap/i,
  /basemaps\.cartocdn\.com/i,
  /storage\.googleapis\.com/i,
]

function shouldNeverCache(url) {
  if (NEVER_CACHE.some((re) => re.test(url.href))) {
    return true
  }
  if (/supabase/i.test(url.hostname)) {
    return true
  }
  if (
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/realtime/') ||
    url.pathname.startsWith('/storage/') ||
    url.pathname.includes('token')
  ) {
    return true
  }
  return false
}

function isShellAsset(url) {
  if (url.origin !== self.location.origin) return false
  if (url.pathname.startsWith('/assets/')) return true
  if (PRECACHE_URLS.includes(url.pathname)) return true
  return false
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key.startsWith('uygunpark-shell-') && key !== SHELL_CACHE).map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (shouldNeverCache(url)) return
  if (request.cache === 'only-if-cached') return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(() =>
          caches.match('/index.html').then((cached) => cached ?? caches.match('/')),
        ),
    )
    return
  }

  if (!isShellAsset(url)) return

  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      fetch(request)
        .then((response) => {
          if (response.ok) void cache.put(request, response.clone())
          return response
        })
        .catch(() => cache.match(request)),
    ),
  )
})