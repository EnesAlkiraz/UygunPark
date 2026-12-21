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
import { PARK_EARN, SHARE_EARN } from '@/features/rewards/tokenRules'
import { FormNotice } from '@/components/FormNotice'
import { EmptyState, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import { Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { ASYNC, NAV, formatDateTime, formatInteger, formatTokenBalance } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

function RewardIcon({ title }: { title: string }) {
  const lower = title.toLowerCase()
  const path =
    lower.includes('akaryakıt') || lower.includes('benzin')
      ? 'M7 20V7a2 2 0 012-2h4a2 2 0 012 2v13M7 10h8M16 8h1.5A1.5 1.5 0 0119 9.5V16a2 2 0 104 0v-5l-2-2'
      : lower.includes('yemek') || lower.includes('kahve')
        ? 'M6 9h9v5a4 4 0 01-4 4H10a4 4 0 01-4-4V9zm9 1h1.5A2.5 2.5 0 0119 12.5 2.5 2.5 0 0116.5 15H15M8 4c.4.8.4 1.7 0 2.5M11 4c.4.8.4 1.7 0 2.5'
        : lower.includes('ispark') || lower.includes('park')
          ? 'M8 20V5h5.5a3.5 3.5 0 010 7H8'
          : lower.includes('spotify')
            ? 'M9 18V7l10-2v11M9 18a2 2 0 11-4 0 2 2 0 014 0zm10-2a2 2 0 11-4 0 2 2 0 014 0z'
            : 'M12 8v13M5 12h14M7.5 8h9A2.5 2.5 0 0019 5.5 2.5 2.5 0 0016.5 3c-1.8 0-3.2 1.4-4.5 3.2C10.7 4.4 9.3 3 7.5 3A2.5 2.5 0 005 5.5 2.5 2.5 0 007.5 8z'

  return (
    <svg className="size-6 text-cta" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d={path} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function RewardsPage() {
  const { session } = useAuth()
  const userId = session?.user.id ?? ''

  const [balance, setBalance] = useState<number | null>(null)
  const [catalog, setCatalog] = useState<RewardCatalogItem[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [couponCode, setCouponCode] = useState<string | null>(null)
  const [panel, setPanel] = useState<'none' | 'coupon'>('none')
  const [copied, setCopied] = useState(false)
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
    setCopied(false)
    try {
      const result = await redeemReward(userId, rewardId)
      setCouponCode(result.couponCode)
      setPanel('coupon')
      await reload()
      setStatus(successStatus('Kupon hazır. Kodu şimdi kopyala; tekrar gösterilmez.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function copyCoupon(): Promise<void> {
    if (!couponCode) return
    try {
      await navigator.clipboard.writeText(couponCode)
      setCopied(true)
    } catch {
      setStatus(errorStatus('Kod kopyalanamadı. Kodu elle seçip kopyala.'))
    }
  }

  const displayBalance = balance ?? 0

  return (
    <Screen title={NAV.jetonlar}>
      {!online ? <OfflineBar /> : null}

      <section
        className="rounded-2xl bg-cta p-5 text-white shadow-sm"
        aria-labelledby="balance-heading"
      >
        <p id="balance-heading" className="text-sm font-medium text-white/90">
          Jeton bakiyen
        </p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{formatTokenBalance(displayBalance)}</p>
        <p className="mt-3 text-sm text-white/90">
          Paylaşım anında jeton yazılmaz; biri doğrulanmış park edince +{SHARE_EARN} paylaşan, +{PARK_EARN} park
          eden.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2">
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
      </div>

      {panel === 'coupon' ? (
        <section className={`${cardClass} flex flex-col gap-2 text-sm`} role="status">
          {couponCode ? (
            <>
              <p className="break-all font-mono">Son kupon kodu: {couponCode}</p>
              <button className={secondaryButtonClass} type="button" onClick={() => void copyCoupon()}>
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </>
          ) : (
            <p className="text-muted">Henüz kupon yok. Katalogdan bir ödül kullanınca kod burada görünür.</p>
          )}
        </section>
      ) : null}

      {initialLoading ? <SkeletonBlock /> : null}
      <FormNotice status={status} />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">Ödül kataloğu</h2>
        {catalog.length === 0 ? (
          <EmptyState title={ASYNC.emptyCatalog} />
        ) : (
          catalog.map((item) => {
            const insufficient = balance !== null && balance < item.tokenCost
            return (
              <article
                key={item.id}
                className={`${cardClass} flex flex-col gap-3 transition-all active:scale-[0.99]`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-mint">
                    <RewardIcon title={item.title} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-ink">{item.title}</p>
                    <p className="text-sm text-muted">
                      {formatInteger(item.tokenCost)} jeton · stok {formatInteger(item.stock)}
                    </p>
                  </div>
                </div>
                <button
                  className={
                    insufficient
                      ? 'min-h-11 w-full rounded-2xl bg-slate-100 px-4 text-sm font-semibold text-slate-500'
                      : 'min-h-11 w-full rounded-2xl bg-mint px-4 text-sm font-semibold text-cta active:scale-95'
                  }
                  type="button"
                  disabled={insufficient}
                  onClick={() => void onRedeem(item.id)}
                >
                  {insufficient ? 'Yetersiz jeton' : 'Kullan'}
                </button>
              </article>
            )
          })
        )}
      </section>

      {couponCode && panel !== 'coupon' ? (
        <section className={`${cardClass} flex flex-col gap-2`} role="status">
          <p className="break-all font-mono text-sm">Kupon kodu: {couponCode}</p>
          <button className={secondaryButtonClass} type="button" onClick={() => void copyCoupon()}>
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
        </section>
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
