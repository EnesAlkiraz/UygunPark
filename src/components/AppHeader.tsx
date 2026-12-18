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

export function AppHeader() {
  const { loading, session, profile, demo } = useAuth()
  const { balance, loading: balanceLoading } = useTokenBalance(session?.user.id)

  return (
    <header className="sticky top-0 z-20 border-b border-muted/15 bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 max-w-lg items-center gap-2 px-4">
        <Link
          className="shrink-0 text-base font-semibold text-accent-dark"
          to={session ? '/harita' : '/'}
          aria-label="UygunPark ana sayfa"
        >
          UygunPark
        </Link>
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs sm:text-sm">
          {demo ? <span className="text-muted">Demo</span> : null}
          {loading ? <span className="text-muted">…</span> : null}
          {session ? (
            <>
              <span className="truncate text-muted" title="Jeton bakiyesi">
                {balanceLoading ? '…' : formatTokenBalance(balance)}
              </span>
              <span className="max-w-[8rem] truncate font-medium text-ink sm:max-w-none" title="Aktif araç sınıfı">
                {vehicleLabel(profile?.vehicleClass)}
              </span>
            </>
          ) : (
            <>
              <Link className="min-h-11 content-center text-accent-dark underline" to="/giris">
                Giriş
              </Link>
              <Link className="min-h-11 content-center text-accent-dark underline" to="/kayit">
                Kayıt
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}