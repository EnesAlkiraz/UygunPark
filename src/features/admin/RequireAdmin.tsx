import { Navigate, Outlet } from 'react-router-dom'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useAuth } from '@/hooks/useAuth'

export function RequireAdmin() {
  const { session } = useAuth()
  const { admin, loading } = useIsAdmin()

  if (!session) {
    return <Navigate to="/giris" replace />
  }
  if (loading) {
    return (
      <p className="px-6 py-8 text-muted" role="status">
        Yükleniyor…
      </p>
    )
  }
  if (!admin) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}