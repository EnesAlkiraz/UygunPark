import { useOnline } from '@/hooks/useOnline'
import { ASYNC, PWA } from '@/lib/i18n/tr'

export function OfflineShellFallback() {
  const online = useOnline()

  if (online) return null

  return (
    <div
      className="mx-auto max-w-lg px-4 py-6"
      role="status"
      aria-live="polite"
    >
      <h1 className="text-lg font-semibold text-ink">{PWA.offlineTitle}</h1>
      <p className="mt-2 text-sm text-muted">{PWA.offlineBody}</p>
      <p className="mt-4 text-sm text-muted">{ASYNC.offline}</p>
    </div>
  )
}