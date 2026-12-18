import type { ReactNode } from 'react'

type ScreenProps = {
  title: string
  children: ReactNode
}

export function Screen({ title, children }: ScreenProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col gap-4 px-6 py-8">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  )
}

export const fieldClass =
  'min-h-11 w-full rounded-md border border-muted/30 bg-surface px-3 text-base text-ink'
export const buttonClass =
  'min-h-11 w-full rounded-md bg-accent px-4 text-surface disabled:opacity-60'
export const secondaryButtonClass =
  'min-h-11 w-full rounded-md border border-muted/40 bg-surface px-4 text-ink disabled:opacity-60'
export const dangerButtonClass =
  'min-h-11 w-full rounded-md bg-danger px-4 text-surface disabled:opacity-60'
