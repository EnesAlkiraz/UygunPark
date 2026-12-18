import { Outlet, useLocation } from 'react-router-dom'
import { AppHeader } from '@/components/AppHeader'
import { BottomNav } from '@/components/BottomNav'
import { FirstUseIntro } from '@/components/FirstUseIntro'
import { NoticeBanner } from '@/components/NoticeBanner'
import { useAuth } from '@/hooks/useAuth'

const MAIN_TAB_PATHS = new Set(['/harita', '/paylas', '/oduller', '/profil'])

export function AppShell() {
  const { session } = useAuth()
  const location = useLocation()
  const showBottomNav = Boolean(session && MAIN_TAB_PATHS.has(location.pathname))

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <AppHeader />
      <NoticeBanner />
      {session ? <FirstUseIntro /> : null}
      <div className={showBottomNav ? 'pb-[calc(3.75rem+env(safe-area-inset-bottom))]' : ''}>
        <Outlet />
      </div>
      {showBottomNav ? <BottomNav /> : null}
    </div>
  )
}