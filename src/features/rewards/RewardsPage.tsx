import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchLedger,
  fetchRewardCatalog,
  fetchTokenBalance,
  redeemReward,
  type LedgerItem,
  type RewardCatalogItem,
} from '@/features/rewards/rewardService'
import { FormNotice } from '@/components/FormNotice'
import { EmptyState, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import { Screen, badgeClass, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { ASYNC, NAV, formatDateTime, formatInteger, formatTokenBalance } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

function rewardEmoji(title: string): string {
  const lower = title.toLowerCase()
  if (lower.includes('akaryakıt') || lower.includes('benzin')) return '⛽'
  if (lower.includes('yemek') || lower.includes('kahve')) return '☕'
  if (lower.includes('ispark') || lower.includes('park')) return '🅿️'
  if (lower.includes('spotify')) return '🎵'
  return '🎁'
}

export function RewardsPage() {
  const { session } = useAuth()
  const userId = session?.user.id ?? ''

  const [balance, setBalance] = useState<number | null>(null)
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [couponCode, setCouponCode] = useState<string | null>(null)
  const [panel, setPanel] = useState<'none' | 'coupon' | 'transfer'>('none')
  const online = useOnline()
  const initialLoading = balance === null && status.kind === 'idle'

  async function reload(): Promise<void> {
    if (!userId) return
    const [nextBalance, nextCatalog, nextLedger] = await Promise.all([
      fetchTokenBalance(userId),
      fetchRewardCatalog(),
      fetchLedger(userId),
    ])
    setBalance(nextBalance)
    setCatalog(nextCatalog)
    setLedger(nextLedger)
  }

  useEffect(() => {
    if (!userId) return
    void Promise.all([fetchTokenBalance(userId), fetchRewardCatalog(), fetchLedger(userId)])
      .then(([nextBalance, nextCatalog, nextLedger]) => {
        setBalance(nextBalance)
        setCatalog(nextCatalog)
        setLedger(nextLedger)
      })
      .catch(() => setStatus(errorStatus('Veri yüklenemedi.')))
  }, [userId])

  async function onRedeem(rewardId: string): Promise<void> {
    setStatus(loadingStatus)
    setCouponCode(null)
    try {
      const result = await redeemReward(userId, rewardId)
      setCouponCode(result.couponCode)
      await reload()
      setStatus(successStatus('Kupon hazır. Kodu şimdi kopyalayın; tekrar gösterilmez.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  const displayBalance = balance ?? 0

  return (
    <Screen title={NAV.jetonlar}>
      {!online ? <OfflineBar /> : null}

      <section
        className="rounded-2xl bg-gradient-to-br from-accent to-accent-dark p-5 text-white shadow-lg"
        aria-labelledby="balance-heading"
      >
        <p id="balance-heading" className="text-sm font-medium text-white/90">
          Jeton bakiyen
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{formatTokenBalance(displayBalance)}</p>
        <p className="mt-1 text-sm text-white/85">Yaklaşık değer: {formatInteger(displayBalance)} TL</p>
        <span className={`${badgeClass} mt-3 border border-white/30 bg-white/15 text-white`}>
          Seviye 2: Paylaşımcı
        </span>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <Link className={`${secondaryButtonClass} px-2 text-center text-xs sm:text-sm`} to="/paylas">
          Jeton kazan
        </Link>
        <button
          className={`${secondaryButtonClass} px-2 text-xs sm:text-sm`}
          type="button"
          onClick={() => setPanel((current) => (current === 'coupon' ? 'none' : 'coupon'))}
        >
          Kupon
        </button>
        <button
          className={`${secondaryButtonClass} px-2 text-xs sm:text-sm`}
          type="button"
          onClick={() => setPanel((current) => (current === 'transfer' ? 'none' : 'transfer'))}
        >
          Transfer
        </button>
      </div>

      {panel === 'coupon' ? (
        <section className={`${cardClass} text-sm`} role="status">
          {couponCode ? (
            <p className="font-mono">Son kupon kodu: {couponCode}</p>
          ) : (
            <p className="text-muted">Henüz kupon yok. Katalogdan bir ödül kullanınca kod burada görünür.</p>
          )}
        </section>
      ) : null}
      {panel === 'transfer' ? (
        <section className={`${cardClass} text-sm text-muted`} role="status">
          Jeton transferi bu sürümde kapalı. Jetonlar paylaşım, varış ve ödül kataloğu ile kullanılır.
        </section>
      ) : null}

      {initialLoading ? <SkeletonBlock /> : null}
      <FormNotice status={status} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">Ödül kataloğu</h2>
        {catalog.length === 0 ? (
          <EmptyState title={ASYNC.emptyCatalog} />
        ) : (
          catalog.map((item) => (
            <article
              key={item.id}
              className={`${cardClass} flex items-center gap-3 border-slate-100 transition-all active:scale-[0.99]`}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-mint text-2xl" aria-hidden>
                {rewardEmoji(item.title)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{item.title}</p>
                <p className="text-sm text-muted">
                  {formatInteger(item.tokenCost)} jeton · stok {formatInteger(item.stock)}
                </p>
              </div>
              <button
                className="shrink-0 rounded-2xl bg-gradient-to-r from-accent to-accent-dark px-4 py-2 text-sm font-semibold text-white shadow-md active:scale-95 disabled:opacity-50"
                type="button"
                disabled={balance !== null && balance < item.tokenCost}
                onClick={() => void onRedeem(item.id)}
              >
                Kullan
              </button>
            </article>
          ))
        )}
      </section>

      {couponCode ? (
        <p className={`${cardClass} border-accent/40 font-mono text-sm`} role="status">
          Kupon kodu: {couponCode}
        </p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">Son hareketler</h2>
        {ledger.length === 0 ? (
          <EmptyState title={ASYNC.emptyLedger} />
        ) : (
          <ul className="flex flex-col gap-2">
            {ledger.map((row) => (
              <li key={row.id} className={`${cardClass} text-sm`}>
                <p className="font-medium text-ink">
                  {row.description || row.kindLabel}
                  <span className={row.amount > 0 ? ' text-accent-dark' : ' text-muted'}>
                    {' '}
                    ({row.amount > 0 ? '+' : ''}
                    {row.amount} Jeton)
                  </span>
                </p>
                <p className="text-xs text-muted">{formatDateTime(row.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Screen>
  )
}