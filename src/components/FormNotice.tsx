import type { FormStatus } from '@/lib/formStatus'

export function FormNotice({ status }: { status: FormStatus }) {
  if (status.kind === 'idle') return null
  if (status.kind === 'loading') {
    return (
      <p role="status" className="text-sm text-muted">
        Yükleniyor…
      </p>
    )
  }
  if (status.kind === 'error') {
    return (
      <p role="alert" className="text-sm text-danger">
        {status.message}
      </p>
    )
  }
  return (
    <p role="status" className="text-sm text-accent-dark">
      {status.message}
    </p>
  )
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-sm text-danger">{message}</p>
}
