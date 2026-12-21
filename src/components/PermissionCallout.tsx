type PermissionCalloutProps = {
  title: string
  body: string
  denied?: string
}

export function PermissionCallout({ title, body, denied }: PermissionCalloutProps) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-canvas px-3 py-2 text-sm">
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-0.5 text-muted">{body}</p>
      {denied ? (
        <p className="mt-1.5 text-danger" role="status">
          {denied}
        </p>
      ) : null}
    </div>
  )
}
