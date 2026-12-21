import { Outlet, useLocation } from 'react-router-dom'
import { AppHeader } from '@/components/AppHeader'
import { BottomNav } from '@/components/BottomNav'
import { FirstUseIntro } from '@/components/FirstUseIntro'
import { IosInstallHint } from '@/components/IosInstallHint'
import { NoticeBanner } from '@/components/NoticeBanner'
import { PwaUpdateBanner } from '@/components/PwaUpdateBanner'
import { useAuth } from '@/hooks/useAuth'
import { PWA } from '@/lib/i18n/tr'

const MAIN_TAB_PATHS = new Set(['/harita', '/paylas', '/oduller', '/profil'])
const IMMERSIVE_HEADER_PATHS = new Set(['/harita'])

export function AppShell() {
  const { session } = useAuth()
  const location = useLocation()
  const showBottomNav = Boolean(
    session && (MAIN_TAB_PATHS.has(location.pathname) || location.pathname.startsWith('/ilan/')),
  )
  const showHeader = !IMMERSIVE_HEADER_PATHS.has(location.pathname)

  return (
    <div className="min-h-dvh bg-canvas text-ink pt-[env(safe-area-inset-top)]">
      <a
        href="#main-content"
        className="absolute -left-[9999px] top-4 z-50 rounded-lg bg-surface px-4 py-2 text-ink shadow-md focus:left-4"
      >
        {PWA.skipToContent}
      </a>
      {showHeader ? <AppHeader /> : null}
      <IosInstallHint />
      <PwaUpdateBanner aboveNav={showBottomNav} />
      <NoticeBanner />
      {session ? <FirstUseIntro /> : null}
      <main
        id="main-content"
        className={showBottomNav ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]' : ''}
      >
        <Outlet />
      </main>
      {showBottomNav ? <BottomNav /> : null}
    </div>
  )
}