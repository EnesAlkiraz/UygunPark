import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { refreshSession as refreshAuthSession } from '@/features/auth/authService'
import { Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { isProfileComplete } from '@/features/profile/vehicle'

function callbackType(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  return hash.get('type') ?? query.get('type')
}

export function AuthCallbackPage() {
  const { loading, session, profile } = useAuth()
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void refreshAuthSession()
      .catch(() => undefined)
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    if (loading || !ready) return
    const type = callbackType()
    if (type === 'recovery') {
      navigate('/parola-yenile', { replace: true })
      return
    }
    if (!session) {
      navigate('/giris', { replace: true })
      return
    }
    navigate(
      isProfileComplete(profile ?? { displayName: null, vehicleClass: null, declaredAdult: false })
        ? '/harita'
        : '/profil/olustur',
      { replace: true },
    )
  }, [loading, navigate, profile, ready, session])

  return (
    <Screen title="Yönlendiriliyor">
      <p className="text-muted" role="status">
        Oturum doğrulanıyor…
      </p>
    </Screen>
  )
}
