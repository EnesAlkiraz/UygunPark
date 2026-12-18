import type { ReactNode } from 'react'
import { ASYNC } from '@/lib/i18n/tr'
import { cardClass } from '@/components/Screen'

export function SkeletonBlock({ lines = 3 }: { lines?: number }) {
  return (
    <div className={`${cardClass} animate-pulse flex flex-col gap-2`} role="status" aria-label={ASYNC.loading}>
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="h-4 rounded-md bg-muted/15" style={{ width: `${92 - index * 12}%` }} />
      ))}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={`${cardClass} text-center text-sm text-muted`}>
      <p className="font-medium text-ink">{title}</p>
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  )
}

export function ErrorPanel({ message }: { message: string }) {
  return (
    <p role="alert" className={`${cardClass} border-danger/30 text-sm text-danger`}>
      {message}
    </p>
  )
}

export function SuccessPanel({ message }: { message: string }) {
  return (
    <p role="status" className={`${cardClass} border-accent/40 text-sm text-accent-dark`}>
      {message}
    </p>
  )
}

export function OfflineBar({ message = ASYNC.offline }: { message?: string }) {
  return (
    <p role="status" className="rounded-2xl border border-muted/25 bg-surface px-4 py-2 text-center text-sm text-muted">
      {message}
    </p>
  )
}