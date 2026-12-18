import { useState } from 'react'
import { buttonClass, cardClass } from '@/components/Screen'
import { PWA } from '@/lib/i18n/tr'

const DISMISS_KEY = 'uygunpark-ios-install-dismissed'

function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua)
  const standalone =
    'standalone' in window.navigator && Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  return ios && !standalone
}

function shouldShowIosHint(): boolean {
  if (!isIosBrowser()) return false
  try {
    return localStorage.getItem(DISMISS_KEY) !== '1'
  } catch {
    return false
  }
}

export function IosInstallHint() {
  const [open, setOpen] = useState(shouldShowIosHint)

  if (!open) return null

  function dismiss(): void {
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* ignore */
    }
    setOpen(false)
  }

  return (
    <div
      className="fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-40 mx-auto max-w-lg px-4"
      role="region"
      aria-label={PWA.iosInstallTitle}
    >
      <div className={`${cardClass} border-accent/25 text-sm shadow-md`}>
        <p className="font-medium text-ink">{PWA.iosInstallTitle}</p>
        <p className="mt-2 text-muted">{PWA.iosInstallSteps}</p>
        <button className={`${buttonClass} mt-4 w-full`} type="button" onClick={dismiss}>
          {PWA.iosInstallDismiss}
        </button>
      </div>
    </div>
  )
}