import { Link, Navigate } from 'react-router-dom'
import { OfflineShellFallback } from '@/components/OfflineShellFallback'
import { buttonClass, secondaryButtonClass } from '@/components/Screen'
import { isProfileComplete } from '@/features/profile/vehicle'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'

export function HomePage() {
  const { loading, session, profile } = useAuth()
  const online = useOnline()

  if (!online) {
    return <OfflineShellFallback />
  }

  if (loading) {
    return (
      <p className="px-6 py-8 text-muted" role="status">
        Oturum kontrol ediliyor…
      </p>
    )
  }

  if (session) {
    const complete = isProfileComplete(
      profile ?? { displayName: null, vehicleClass: null, declaredAdult: false },
    )
    return <Navigate to={complete ? '/harita' : '/profil/olustur'} replace />
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col justify-center gap-6 px-6 py-8">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-dark">UygunPark</p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Yakındaki boş park yerini bul.</h1>
        <p className="text-muted">Haritadan yer ara veya hesabınla giriş yap.</p>
      </div>
      <div className="flex flex-col gap-3">
        <Link className={buttonClass} to="/harita">
          Haritayı aç
        </Link>
        <Link className={secondaryButtonClass} to="/giris">
          Giriş yap
        </Link>
      </div>
    </div>
  )
}
