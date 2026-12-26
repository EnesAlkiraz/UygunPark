import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchLedger,
  fetchRewardCatalog,
  fetchTokenBalance,
  redeemReward,
  type LedgerItem,
  type RewardCatalogItem,
} from '@/features/rewards/rewardService'
import { PARK_EARN, SHARE_EARN, TOKEN_TL_VALUE, rewardTlValue } from '@/features/rewards/tokenRules'
import { FormNotice } from '@/components/FormNotice'
import { EmptyState, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import { Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { ASYNC, NAV, formatDateTime, formatInteger, formatTokenBalance } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

type IconName =
  | 'fuel'
  | 'parking'
  | 'coffee'
  | 'shopping'
  | 'gift'
  | 'music'
  | 'coins'
  | 'arrowDownLeft'
  | 'arrowUpRight'

type RewardKind = 'fuel' | 'food' | 'music' | 'gift'

type RewardVisual = {
  kind: RewardKind
  src: string
  fallbackClass: string
  blurb: string
  icon: IconName
}

const ICON_NODES: Record<IconName, ReactNode> = {
  fuel: (
    <>
      <path d="M3 22V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
      <path d="M3 22h14" />
      <path d="M7 10h6" />
      <path d="M15 8h1.5A2.5 2.5 0 0 1 19 10.5V16a2 2 0 1 0 4 0v-5.2a2 2 0 0 0-.6-1.4L20 7" />
    </>
  ),
  parking: (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 17V7h4a3 3 0 0 1 0 6H9" />
    </>
  ),
  coffee: (
    <>
      <path d="M10 2v2" />
      <path d="M14 2v2" />
      <path d="M6 2v2" />
      <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h12" />
      <path d="M16 8h1a4 4 0 1 1 0 8h-1" />
    </>
  ),
  shopping: (
    <>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13" />
      <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
    </>
  ),
  music: (
    <>
      <path d="M3 14v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2Z" />
      <path d="M16 14v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-1a2 2 0 0 0-2 2Z" />
      <path d="M5 12V9a7 7 0 0 1 14 0v3" />
    </>
  ),
  coins: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
      <path d="M7 6h1v4" />
      <path d="m16.71 13.88.7.71-2.82 2.82" />
    </>
  ),
  arrowDownLeft: (
    <>
      <path d="M17 7 7 17" />
      <path d="M17 17H7V7" />
    </>
  ),
  arrowUpRight: (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
}

function LineIcon({ name, className }: { name: IconName; className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICON_NODES[name]}
    </svg>
  )
}

function rewardVisual(title: string): RewardVisual {
  const lower = title.toLocaleLowerCase('tr-TR')
  if (lower.includes('akaryakıt') || lower.includes('benzin') || lower.includes('yakıt')) {
    return {
      kind: 'fuel',
      src: '/rewards/fuel.svg',
      fallbackClass: 'from-amber-400 via-orange-500 to-emerald-700',
      blurb: 'Yakıt istasyonunda kullanabileceğin kupon.',
      icon: 'fuel',
    }
  }
  if (
    lower.includes('yemeksepeti') ||
    lower.includes('yemek') ||
    lower.includes('market') ||
    lower.includes('alışveriş')
  ) {
    return {
      kind: 'food',
      src: '/rewards/food.svg',
      fallbackClass: 'from-rose-400 via-orange-500 to-orange-700',
      blurb: 'Paket serviste kullanabileceğin yemek kuponu.',
      icon: 'shopping',
    }
  }
  if (lower.includes('spotify') || lower.includes('müzik') || lower.includes('kulaklık')) {
    return {
      kind: 'music',
      src: '/rewards/music.svg',
      fallbackClass: 'from-emerald-400 via-emerald-600 to-emerald-950',
      blurb: 'Bir aylık müzik üyeliği kuponu.',
      icon: 'music',
    }
  }
  return {
    kind: 'gift',
    src: '/rewards/gift.svg',
    fallbackClass: 'from-emerald-300 via-emerald-500 to-cta',
    blurb: 'Jetonlarınla kullanabileceğin sürpriz ödül.',
    icon: 'gift',
  }
}

function RewardCover({ title, stock, tokenCost }: { title: string; stock: number; tokenCost: number }) {
  const visual = rewardVisual(title)
  const [failed, setFailed] = useState(false)

  return (
    <div className={`relative h-36 overflow-hidden rounded-t-2xl bg-gradient-to-br ${visual.fallbackClass}`}>
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="absolute -left-6 top-4 h-24 w-24 rounded-full bg-white/20" />
          <span className="absolute -right-4 bottom-2 h-28 w-28 rounded-full bg-black/10" />
          <span className="absolute left-1/3 top-8 h-16 w-16 rounded-full bg-white/15" />
          <LineIcon name={visual.icon} className="relative h-16 w-16 text-white drop-shadow-sm" />
        </div>
      ) : (
        <img
          src={visual.src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
      <span className="absolute left-3 top-3 rounded-full bg-white/80 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur-sm">
        Stok: {formatInteger(stock)}
      </span>
      <span className="absolute right-3 top-3 rounded-full bg-cta px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
        {formatInteger(tokenCost)} jeton
      </span>
    </div>
  )
}

function LedgerIcon({ amount }: { amount: number }) {
  const earned = amount > 0
  return (
    <LineIcon
      name={earned ? 'arrowDownLeft' : 'arrowUpRight'}
      className={earned ? 'h-[22px] w-[22px] text-emerald-700' : 'h-[22px] w-[22px] text-ink'}
    />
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
  const [panel, setPanel] = useState<'earn' | 'coupon'>('earn')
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
  const redeeming = status.kind === 'loading'

  return (
    <Screen title={NAV.jetonlar}>
      {!online ? <OfflineBar /> : null}

      <section
        className="rounded-2xl bg-cta p-5 text-white shadow-sm"
        aria-labelledby="balance-heading"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p id="balance-heading" className="text-sm font-medium text-white/90">
              Jeton bakiyen
            </p>
            <p className="mt-1 text-4xl font-bold tracking-tight">{formatTokenBalance(displayBalance)}</p>
          </div>
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15">
            <LineIcon name="coins" className="h-[22px] w-[22px] text-white" />
          </span>
        </div>
        <p className="mt-3 text-sm text-white/90">
          Paylaşım anında jeton yazılmaz; biri doğrulanmış park edince +{SHARE_EARN} paylaşan, +{PARK_EARN} park
          eden.
        </p>
      </section>

      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Jeton işlemleri">
        <button
          className={
            panel === 'earn'
              ? 'flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-white px-3 text-sm font-semibold text-emerald-700 shadow-sm'
              : 'flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-ink'
          }
          type="button"
          role="tab"
          aria-selected={panel === 'earn'}
          onClick={() => setPanel('earn')}
        >
          Jeton kazan
        </button>
        <button
          className={
            panel === 'coupon'
              ? 'flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl bg-white px-3 text-sm font-semibold text-emerald-700 shadow-sm'
              : 'flex min-h-11 items-center justify-center whitespace-nowrap rounded-xl px-3 text-sm font-medium text-ink'
          }
          type="button"
          role="tab"
          aria-selected={panel === 'coupon'}
          onClick={() => setPanel('coupon')}
        >
          Kupon
        </button>
      </div>

      {initialLoading ? <SkeletonBlock /> : null}
      <FormNotice status={status} />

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
      ) : (
        <>
          <p className="text-sm text-muted">
            Jeton kazanmak için yer paylaş veya doğrulanmış varış yap.{' '}
            <Link className="font-medium text-accent-dark underline" to="/paylas">
              Paylaş
            </Link>
          </p>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-ink">Ödül kataloğu</h2>
            <p className="text-sm text-muted">1 jeton = {TOKEN_TL_VALUE} TL</p>
            {catalog.length === 0 ? (
              <EmptyState title={ASYNC.emptyCatalog} />
            ) : (
              catalog.map((item) => {
                const insufficient = balance !== null && balance < item.tokenCost
                const visual = rewardVisual(item.title)
                return (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-2xl border border-slate-200/70 bg-surface shadow-sm transition-all active:scale-[0.99]"
                  >
                    <RewardCover title={item.title} stock={item.stock} tokenCost={item.tokenCost} />
                    <div className="flex flex-col gap-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-base font-semibold leading-snug text-ink">{item.title}</p>
                          <p className="mt-1 text-sm leading-snug text-muted">
                            {formatInteger(rewardTlValue(item.tokenCost))} TL · {visual.blurb}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-accent-dark">
                          {formatInteger(item.tokenCost)} jeton
                        </span>
                      </div>
                      <button
                        className={
                          insufficient || redeeming
                            ? 'min-h-11 w-full rounded-2xl bg-slate-100 px-4 text-sm font-semibold text-slate-500'
                            : 'min-h-11 w-full rounded-2xl bg-mint px-4 text-sm font-semibold text-cta active:scale-95'
                        }
                        type="button"
                        disabled={insufficient || redeeming}
                        onClick={() => void onRedeem(item.id)}
                      >
                        {insufficient ? 'Yetersiz jeton' : 'Kullan'}
                      </button>
                    </div>
                  </article>
                )
              })
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-ink">Son hareketler</h2>
            {ledger.length === 0 ? (
              <EmptyState title={ASYNC.emptyLedger} />
            ) : (
              <ul className="flex flex-col gap-2">
                {ledger.map((row) => {
                  const earned = row.amount > 0
                  return (
                    <li key={row.id} className={`${cardClass} flex items-start gap-3 text-sm`}>
                      <span
                        className={
                          earned
                            ? 'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50'
                            : 'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50'
                        }
                      >
                        <LedgerIcon amount={row.amount} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">
                          {row.description || row.kindLabel}
                          <span className={earned ? ' text-accent-dark' : ' text-muted'}>
                            {' '}
                            ({earned ? '+' : ''}
                            {row.amount} Jeton)
                          </span>
                        </p>
                        <p className="text-xs text-muted">{formatDateTime(row.createdAt)}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </Screen>
  )
}
