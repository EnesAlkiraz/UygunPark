import { NavLink } from 'react-router-dom'
import { NAV } from '@/lib/i18n/tr'

const tabs = [
  { to: '/harita', label: NAV.harita },
  { to: '/paylas', label: NAV.paylas },
  { to: '/oduller', label: NAV.jetonlar },
  { to: '/profil', label: NAV.profil },
] as const

export function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-muted/15 bg-surface pb-[env(safe-area-inset-bottom)]"
      aria-label="Ana menü"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium ${
                  isActive ? 'text-accent-dark' : 'text-muted'
                }`
              }
              to={tab.to}
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}