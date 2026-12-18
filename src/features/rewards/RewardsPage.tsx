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
import { Screen, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function RewardsPage() {
  const { session } = useAuth()
  const userId = session?.user.id ?? ''

  const [balance, setBalance] = useState<number | null>(null)
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [couponCode, setCouponCode] = useState<string | null>(null)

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
    <Screen title="Jeton ve ödüller">
      <p className="text-sm text-muted">
        Bakiye hareket toplamından hesaplanır. Ödüller yalnızca doğrulanmış varış sonrası yazılır.
      </p>
      <p className="text-lg font-medium" role="status">
        Bakiye: {balance === null ? '…' : balance} jeton
      </p>
      <FormNotice status={status} />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Ödül kataloğu</h2>
        {catalog.length === 0 ? (
          <p className="text-sm text-muted">Aktif ödül yok veya stok tükendi.</p>
        ) : (
          catalog.map((item) => (
            <article
              key={item.id}
              className="flex flex-col gap-2 rounded-md border border-muted/25 bg-surface p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-sm text-muted">
                    {item.tokenCost} jeton · stok {item.stock}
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
        <p className="rounded-md border border-accent/40 bg-surface p-3 font-mono text-sm" role="status">
          Kupon kodu: {couponCode}
        </p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Jeton hareketleri</h2>
        {ledger.length === 0 ? (
          <p className="text-sm text-muted">Henüz hareket yok.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {ledger.map((row) => (
              <li key={row.id} className="rounded-md border border-muted/20 p-3 text-sm">
                <p className="font-medium">
                  {row.kindLabel} · {row.amount > 0 ? '+' : ''}
                  {row.amount}
                </p>
                <p className="text-muted">{row.description}</p>
                {row.spotId ? <p className="text-xs text-muted">İlan: {row.spotId}</p> : null}
                <p className="text-xs text-muted">{new Date(row.createdAt).toLocaleString('tr-TR')}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

    </Screen>
  )
}