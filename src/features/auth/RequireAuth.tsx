import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

export function RequireAuth() {
  const { loading, session } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <p className="px-6 py-8 text-muted" role="status">
        Oturum kontrol ediliyor…
      </p>
    )
  }

  if (!session) {
    return <Navigate to="/giris" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
