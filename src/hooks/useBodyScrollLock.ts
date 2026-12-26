import { useEffect } from 'react'

/** Modal açıkken arka plan kaymasını kilitler. */
export function useBodyScrollLock(locked = true): void {
  useEffect(() => {
    if (!locked) return
    const html = document.documentElement
    const previousHtmlOverflow = html.style.overflow
    const previousBodyOverflow = document.body.style.overflow
    html.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      html.style.overflow = previousHtmlOverflow
      document.body.style.overflow = previousBodyOverflow
    }
  }, [locked])
}
