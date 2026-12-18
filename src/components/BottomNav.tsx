import { NavLink } from 'react-router-dom'
import { CoinIcon, MapIcon, ProfileIcon, ShareIcon } from '@/components/NavIcons'
import { NAV } from '@/lib/i18n/tr'

const tabs = [
  { to: '/harita', label: NAV.harita, Icon: MapIcon },
  { to: '/paylas', label: NAV.paylas, Icon: ShareIcon },
  { to: '/oduller', label: 'Jeton', Icon: CoinIcon },
  { to: '/profil', label: NAV.profil, Icon: ProfileIcon },
] as const

export function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(15,23,42,0.06)] backdrop-blur-md"
      aria-label="Ana menü"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink
              className={({ isActive }) =>
                `flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 px-1 text-[0.65rem] font-medium transition-all duration-200 sm:text-xs ${
                  isActive ? '-translate-y-0.5 text-accent-dark' : 'text-muted'
                }`
              }
              to={tab.to}
            >
              {({ isActive }) => (
                <>
                  <tab.Icon className={`size-[1.35rem] ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                  <span className={isActive ? 'font-semibold' : ''}>{tab.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}