import { useEffect, useState } from 'react'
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
import { Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { ASYNC, NAV, formatDateTime, formatInteger, formatTokenBalance } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

export function RewardsPage() {
  const { session } = useAuth()
  const userId = session?.user.id ?? ''

  const [balance, setBalance] = useState<number | null>(null)
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [couponCode, setCouponCode] = useState<string | null>(null)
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

  return (
    <Screen title={NAV.jetonlar}>
      {!online ? <OfflineBar /> : null}
      <p className="text-sm text-muted">
        Bakiye hareket toplamından hesaplanır. Ödüller yalnızca doğrulanmış varış sonrası yazılır.
      </p>
      <p className={`${cardClass} text-lg font-semibold`} role="status">
        Bakiye: {formatTokenBalance(balance)}
      </p>
      {initialLoading ? <SkeletonBlock /> : null}
      <FormNotice status={status} />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Ödül kataloğu</h2>
        {catalog.length === 0 ? (
          <EmptyState title={ASYNC.emptyCatalog} />
        ) : (
          catalog.map((item) => (
            <article key={item.id} className={`${cardClass} flex flex-col gap-2`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted">
                    {formatInteger(item.tokenCost)} jeton · stok {formatInteger(item.stock)}
                  </p>
                </div>
                <button
                  className={secondaryButtonClass}
                  type="button"
                  disabled={balance !== null && balance < item.tokenCost}
                  onClick={() => void onRedeem(item.id)}
                >
                  Kullan
                </button>
              </div>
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
        <h2 className="text-lg font-medium">Jeton hareketleri</h2>
        {ledger.length === 0 ? (
          <EmptyState title={ASYNC.emptyLedger} />
        ) : (
          <ul className="flex flex-col gap-2">
            {ledger.map((row) => (
              <li key={row.id} className={`${cardClass} text-sm`}>
                <p className="font-medium">
                  {row.kindLabel} · {row.amount > 0 ? '+' : ''}
                  {row.amount}
                </p>
                <p className="text-muted">{row.description}</p>
                {row.spotId ? <p className="text-xs text-muted">İlan: {row.spotId}</p> : null}
                <p className="text-xs text-muted">{formatDateTime(row.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

    </Screen>
  )
}