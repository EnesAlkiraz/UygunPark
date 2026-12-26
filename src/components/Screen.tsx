import type { ReactNode } from 'react'

type ScreenProps = {
  title?: string
  children: ReactNode
  /** Harita gibi tam genişlik düzenler */
  flush?: boolean
}

export const cardClass =
  'rounded-2xl border border-slate-200/70 bg-surface p-4 shadow-sm'

export function Screen({ title, children, flush }: ScreenProps) {
  return (
    <div
      className={
        flush
          ? 'flex min-h-[calc(100dvh-3.5rem)] flex-col'
          : 'mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col gap-4 overflow-x-hidden px-4 py-5 sm:px-6'
      }
    >
      {title ? (
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {title}
        </h1>
      ) : null}
      {children}
    </div>
  )
}

export const fieldClass =
  'min-h-11 w-full rounded-2xl border border-slate-200 bg-surface px-3 text-base text-ink transition-all duration-200 focus:border-accent focus:ring-2 focus:ring-accent/20'
export const buttonClass =
  'min-h-11 w-full rounded-2xl bg-cta px-4 font-semibold text-white shadow-sm transition-all duration-200 hover:bg-cta-hover active:scale-95 disabled:opacity-60'
export const secondaryButtonClass =
  'min-h-11 w-full rounded-2xl border border-slate-200 bg-surface px-4 font-medium text-ink transition-all duration-200 active:scale-95 disabled:opacity-60'
export const dangerButtonClass =
  'min-h-11 w-full rounded-2xl bg-danger px-4 font-medium text-white transition-all duration-200 active:scale-95 disabled:opacity-60'
export const badgeClass =
  'inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 text-xs font-medium text-accent-dark'

/** Leaflet katmanlarının (400–1000) üstünde ortak modal örtüsü */
export const overlayClass =
  'uygunpark-overlay fixed inset-0 z-[1100] flex items-end justify-center bg-ink/40'
