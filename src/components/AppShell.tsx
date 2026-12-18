import { Outlet } from 'react-router-dom'

export function AppShell() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <Outlet />
    </div>
  )
}
