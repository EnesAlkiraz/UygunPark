import { useEffect, useState } from 'react'
import { demoIsAdmin } from '@/features/rewards/mockRewards'
import {
  adminRestockReward,
  fetchLedger,
  fetchRewardCatalog,
  fetchTokenBalance,
  redeemReward,
  type LedgerItem,
  type RewardCatalogItem,
} from '@/features/rewards/rewardService'
import { FormNotice } from '@/components/FormNotice'
import { buttonClass, Screen, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function RewardsPage() {
  const { session, demo } = useAuth()
  const userId = session?.user.id ?? ''
  const email = session?.user.email

  const [balance, setBalance] = useState<number | null>(null)
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [couponCode, setCouponCode] = useState<string | null>(null)
  const [restockAmount, setRestockAmount] = useState('1')
  const [pickReward, setPickReward] = useState('')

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
    if (!pickReward && nextCatalog[0]) setPickReward(nextCatalog[0].id)
  }

  useEffect(() => {
    if (!userId) return
    void Promise.all([fetchTokenBalance(userId), fetchRewardCatalog(), fetchLedger(userId)])
      .then(([nextBalance, nextCatalog, nextLedger]) => {
        setBalance(nextBalance)
        setCatalog(nextCatalog)
        setLedger(nextLedger)
        setPickReward((current) => current || nextCatalog[0]?.id || '')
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

  async function onRestock(): Promise<void> {
    const amount = Number.parseInt(restockAmount, 10)
    if (!pickReward || !Number.isFinite(amount)) return
    setStatus(loadingStatus)
    try {
      await adminRestockReward(email, pickReward, amount)
      await reload()
      setStatus(successStatus('Stok eklendi.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  const isAdmin = demo ? demoIsAdmin(email) : false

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

      {isAdmin ? (
        <section className="flex flex-col gap-2 border-t border-muted/20 pt-4">
          <h2 className="text-lg font-medium">Demo yönetici stok</h2>
          <p className="text-xs text-muted">Hesap: {email}</p>
          <label className="text-sm">
            Ödül
            <select
              className="mt-1 min-h-11 w-full rounded-md border border-muted/30 bg-surface px-3"
              value={pickReward}
              onChange={(event) => setPickReward(event.target.value)}
            >
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Adet
            <input
              className="mt-1 min-h-11 w-full rounded-md border border-muted/30 bg-surface px-3"
              inputMode="numeric"
              value={restockAmount}
              onChange={(event) => setRestockAmount(event.target.value)}
            />
          </label>
          <button className={buttonClass} type="button" onClick={() => void onRestock()}>
            Stok ekle
          </button>
        </section>
      ) : null}
    </Screen>
  )
}