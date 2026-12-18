import { Link } from 'react-router-dom'
import { VEHICLE_LABELS } from '@/features/auth/constants'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { useAuth } from '@/hooks/useAuth'
import { formatTokenBalance } from '@/lib/i18n/tr'
import type { VehicleClass } from '@/types'

function vehicleLabel(vehicleClass: VehicleClass | null | undefined): string {
  if (!vehicleClass) return 'Araç seçilmedi'
  return VEHICLE_LABELS[vehicleClass]
}

function initials(name: string | null | undefined, email: string | undefined): string {
  const base = name?.trim() || email?.split('@')[0] || '?'
  const parts = base.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return base.slice(0, 2).toUpperCase()
}

export function AppHeader() {
  const { loading, session, profile } = useAuth()
  const { balance, loading: balanceLoading } = useTokenBalance(session?.user.id)

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-surface/90 shadow-sm backdrop-blur-md">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-3 px-4">
        <Link
          className="shrink-0 bg-gradient-to-r from-accent to-accent-dark bg-clip-text text-lg font-bold tracking-tight text-transparent"
          to={session ? '/harita' : '/'}
          aria-label="UygunPark ana sayfa"
        >
          UygunPark
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          {loading ? <span className="text-sm text-muted">…</span> : null}
          {session ? (
            <>
              <span
                className="hidden max-w-[7rem] truncate text-xs font-medium text-slate sm:inline sm:max-w-none sm:text-sm"
                title="Aktif araç sınıfı"
              >
                {vehicleLabel(profile?.vehicleClass)}
              </span>
              <span
                className="rounded-full bg-gradient-to-r from-accent to-accent-dark px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
                title="Jeton bakiyesi"
              >
                {balanceLoading ? '…' : formatTokenBalance(balance)}
              </span>
              <Link
                to="/profil"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark ring-2 ring-accent/20 transition-all active:scale-95"
                aria-label="Profil"
              >
                {initials(profile?.displayName, session.user.email)}
              </Link>
            </>
          ) : (
            <>
              <Link
                className="min-h-11 content-center rounded-full px-3 text-sm font-medium text-accent-dark transition-all active:scale-95"
                to="/giris"
              >
                Giriş
              </Link>
              <Link
                className="min-h-11 content-center rounded-full bg-gradient-to-r from-accent to-accent-dark px-4 text-sm font-semibold text-white shadow-sm transition-all active:scale-95"
                to="/kayit"
              >
                Kayıt
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}