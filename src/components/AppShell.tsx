import { Link, Outlet } from 'react-router-dom'
import { NoticeBanner } from '@/components/NoticeBanner'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useAuth } from '@/hooks/useAuth'

export function AppShell() {
  const { loading, session, signOut, demo } = useAuth()
  const { admin } = useIsAdmin()

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="flex min-h-14 items-center justify-between gap-3 px-4">
        <Link className="text-sm font-medium text-accent" to="/">
          UygunPark
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {demo ? <span className="text-muted">Demo</span> : null}
          {loading ? <span className="text-muted">…</span> : null}
          {session ? (
            <>
              <Link className="min-h-11 content-center text-accent underline" to="/harita">
                Harita
              </Link>
              <Link className="min-h-11 content-center text-accent underline" to="/paylas">
                Paylaş
              </Link>
              <Link className="min-h-11 content-center text-accent underline" to="/oduller">
                Ödüller
              </Link>
              <Link className="min-h-11 min-w-11 content-center text-accent underline" to="/profil">
                Profil
              </Link>
              {admin ? (
                <Link className="min-h-11 content-center text-accent underline" to="/yonetim">
                  Yönetim
                </Link>
              ) : null}
              <button
                className="min-h-11 text-muted underline"
                type="button"
                onClick={() => void signOut()}
              >
                Çıkış
              </button>
            </>
          ) : (
            <>
              <Link className="min-h-11 content-center text-accent underline" to="/giris">
                Giriş
              </Link>
              <Link className="min-h-11 content-center text-accent underline" to="/kayit">
                Kayıt
              </Link>
            </>
          )}
        </nav>
      </header>
      <NoticeBanner />
      <Outlet />
    </div>
  )
}
