export type SwUpdateHandler = (registration: ServiceWorkerRegistration) => void

export function registerServiceWorker(onUpdateReady: SwUpdateHandler): void {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  void navigator.serviceWorker
    .register('/sw.js')
    .then((registration) => {
      if (registration.waiting) {
        onUpdateReady(registration)
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            onUpdateReady(registration)
          }
        })
      })
    })
    .catch(() => {
      /* SW desteklenmiyor veya kayıt başarısız — sessizce devam */
    })
}

export function applyServiceWorkerUpdate(registration: ServiceWorkerRegistration): void {
  const waiting = registration.waiting
  if (!waiting) return
  waiting.postMessage({ type: 'SKIP_WAITING' })
}