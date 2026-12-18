import { Link } from 'react-router-dom'
import { OfflineShellFallback } from '@/components/OfflineShellFallback'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { usePublicEnv } from '@/hooks/usePublicEnv'

export function HomePage() {
  const env = usePublicEnv()
  const { session, demo } = useAuth()
  const online = useOnline()

  if (!online) {
    return <OfflineShellFallback />
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col justify-center gap-4 px-6">
      <p className="text-sm font-medium text-accent">UygunPark</p>
      <h1 className="text-3xl font-semibold">Yerel demo</h1>
      <p className="text-muted">
        {env.configured
          ? 'Supabase istemcisi hazır. Kayıt ve giriş gerçek Auth kullanır.'
          : 'Supabase yok. Demo oturum ile kayıt, giriş ve profil açılır.'}
      </p>
      {demo ? <p className="text-sm text-muted">SMTP, CAPTCHA ve PWA e-posta dönüşü: N/A - yerel/demo.</p> : null}
      {session ? (
        <div className="flex gap-4">
          <Link className="min-h-11 content-center text-accent underline" to="/harita">
            Haritada ara
          </Link>
          <Link className="min-h-11 content-center text-accent underline" to="/paylas">
            Park yeri paylaş
          </Link>
          <Link className="min-h-11 content-center text-accent underline" to="/profil">
            Profile git
          </Link>
        </div>
      ) : (
        <div className="flex gap-4">
          <Link className="min-h-11 content-center text-accent underline" to="/giris">
            Giriş
          </Link>
          <Link className="min-h-11 content-center text-accent underline" to="/kayit">
            Kayıt
          </Link>
        </div>
      )}
    </div>
  )
}
