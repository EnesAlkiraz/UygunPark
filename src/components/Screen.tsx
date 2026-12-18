import type { ReactNode } from 'react'

type ScreenProps = {
  title: string
  children: ReactNode
}

export const cardClass =
  'rounded-2xl border border-muted/20 bg-surface p-4 shadow-sm'

export function Screen({ title, children }: ScreenProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col gap-4 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      {children}
    </main>
  )
}

export const fieldClass =
  'min-h-11 w-full rounded-2xl border border-muted/25 bg-surface px-3 text-base text-ink'
export const buttonClass =
  'min-h-11 w-full rounded-2xl bg-accent px-4 text-surface font-medium active:bg-accent-dark disabled:opacity-60'
export const secondaryButtonClass =
  'min-h-11 w-full rounded-2xl border border-muted/30 bg-surface px-4 text-ink font-medium disabled:opacity-60'
export const dangerButtonClass =
  'min-h-11 w-full rounded-2xl bg-danger px-4 text-surface font-medium disabled:opacity-60'
