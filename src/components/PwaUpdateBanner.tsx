import { useEffect, useState } from 'react'
import { buttonClass } from '@/components/Screen'
import { PWA } from '@/lib/i18n/tr'
import { applyServiceWorkerUpdate, registerServiceWorker } from '@/lib/registerServiceWorker'

export function PwaUpdateBanner({ aboveNav = false }: { aboveNav?: boolean }) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    registerServiceWorker((reg) => setRegistration(reg))

    const onControllerChange = () => {
      window.location.reload()
    }
    navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange)
    return () => navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange)
  }, [])

  if (!registration?.waiting) return null

  return (
    <div
      className={`fixed inset-x-3 z-40 mx-auto flex max-w-lg items-center gap-3 rounded-2xl border border-accent/30 bg-surface px-4 py-3 shadow-lg ${
        aboveNav
          ? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
          : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
      }`}
      role="status"
      aria-live="polite"
    >
      <p className="flex-1 text-sm text-ink">{PWA.updateReady}</p>
      <button
        className={`${buttonClass} shrink-0 px-4 py-2 text-sm`}
        type="button"
        onClick={() => applyServiceWorkerUpdate(registration)}
      >
        {PWA.updateAction}
      </button>
    </div>
  )
}