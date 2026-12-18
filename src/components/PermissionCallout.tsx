import { cardClass } from '@/components/Screen'

type PermissionCalloutProps = {
  title: string
  body: string
  denied?: string
}

export function PermissionCallout({ title, body, denied }: PermissionCalloutProps) {
  return (
    <div className={`${cardClass} text-sm`}>
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-1 text-muted">{body}</p>
      {denied ? (
        <p className="mt-2 text-danger" role="status">
          {denied}
        </p>
      ) : null}
    </div>
  )
}