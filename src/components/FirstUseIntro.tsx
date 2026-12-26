import { useEffect, useRef, useState } from 'react'
import { OverlayPortal } from '@/components/OverlayPortal'
import { buttonClass, cardClass, overlayClass } from '@/components/Screen'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { hasSeenIntro, markIntroSeen } from '@/lib/introSeen'
import { INTRO, TOPLULUK_KURALLARI } from '@/lib/i18n/tr'

export function FirstUseIntro() {
  const [open, setOpen] = useState(() => !hasSeenIntro())
  const dismissRef = useRef<HTMLButtonElement>(null)
  useBodyScrollLock(open)

  useEffect(() => {
    if (open) dismissRef.current?.focus()
  }, [open])

  if (!open) return null

  function dismiss(): void {
    markIntroSeen()
    setOpen(false)
  }

  return (
    <OverlayPortal>
      <div
        className={`${overlayClass} p-4 sm:items-center`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-title"
      >
        <div
          className={`${cardClass} max-h-[90dvh] w-full max-w-lg overflow-y-auto shadow-lg`}
        >
          <h2 id="intro-title" className="text-xl font-semibold">
            {INTRO.title}
          </h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted">
            {INTRO.how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <h3 className="mt-4 text-sm font-medium">{INTRO.rulesTitle}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {TOPLULUK_KURALLARI.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          <button
            ref={dismissRef}
            className={`${buttonClass} mt-6`}
            type="button"
            onClick={dismiss}
          >
            {INTRO.dismiss}
          </button>
        </div>
      </div>
    </OverlayPortal>
  )
}
