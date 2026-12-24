import { assertDemoUserActive } from '@/features/admin/demoUserState'
import { demoIsAdminUser } from '@/features/admin/adminRole'
import { findDemoSpot } from '@/features/spots/mockSpots'
import {
  canonicalPair,
  DAILY_EARN_CAP,
  PARK_EARN,
  PAIR_WINDOW_MS,
  SHARE_EARN,
  type LedgerKind,
} from '@/features/rewards/tokenRules'

const STORE_KEY = 'uygunpark.demo.rewards'

export type DemoReward = {
  id: string
  title: string
  tokenCost: number
  stock: number
  active: boolean
  validUntil: string
}

export type DemoLedgerRow = {
  id: string
  userId: string
  kind: LedgerKind
  amount: number
  spotId: string | null
  reservationId: string | null
  redemptionId: string | null
  counterpartyId: string | null
  createdAt: string
}

export type DemoRedemption = {
  id: string
  userId: string
  rewardId: string
  tokenCost: number
  createdAt: string
  refundedAt: string | null
  couponCode: string
  couponExpiresAt: string
}

type DemoPair = { low: string; high: string; spotId: string; createdAt: string }

type IdemRow = { action: string; key: string; response: unknown }

type StoreShape = {
  rewards: DemoReward[]
  ledger: DemoLedgerRow[]
  pairs: DemoPair[]
  redemptions: DemoRedemption[]
  coupons: { id: string; rewardId: string; code: string; expiresAt: string; redemptionId: string | null }[]
  idem: IdemRow[]
}

const DEFAULT_REWARDS: DemoReward[] = [
  {
    id: 'b1000000-0000-4000-8000-000000000001',
    title: 'Akaryakıt kuponu (1000 TL)',
    tokenCost: 100,
    stock: 3,
    active: true,
    validUntil: new Date(Date.now() + 365 * 86400000).toISOString(),
  },
  {
    id: 'b1000000-0000-4000-8000-000000000002',
    title: 'Yemeksepeti kuponu (200 TL)',
    tokenCost: 20,
    stock: 3,
    active: true,
    validUntil: new Date(Date.now() + 365 * 86400000).toISOString(),
  },
  {
    id: 'b1000000-0000-4000-8000-000000000003',
    title: 'Spotify Premium (1 ay, 100 TL)',
    tokenCost: 10,
    stock: 2,
    active: true,
    validUntil: new Date(Date.now() + 365 * 86400000).toISOString(),
  },
]

const DEFAULT_COUPONS = [
  { id: 'c1', rewardId: DEFAULT_REWARDS[0].id, code: 'AKR-DEMO-0001' },
  { id: 'c2', rewardId: DEFAULT_REWARDS[0].id, code: 'AKR-DEMO-0002' },
  { id: 'c3', rewardId: DEFAULT_REWARDS[0].id, code: 'AKR-DEMO-0003' },
  { id: 'c4', rewardId: DEFAULT_REWARDS[1].id, code: 'YMK-DEMO-0001' },
  { id: 'c5', rewardId: DEFAULT_REWARDS[1].id, code: 'YMK-DEMO-0002' },
  { id: 'c6', rewardId: DEFAULT_REWARDS[1].id, code: 'YMK-DEMO-0003' },
  { id: 'c7', rewardId: DEFAULT_REWARDS[2].id, code: 'SPT-DEMO-0001' },
  { id: 'c8', rewardId: DEFAULT_REWARDS[2].id, code: 'SPT-DEMO-0002' },
]

let state: StoreShape | null = null

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function couponExpiry(now: number): string {
  return new Date(now + 180 * 86400000).toISOString()
}

function defaultStore(now: number): StoreShape {
  return {
    rewards: DEFAULT_REWARDS.map((row) => ({ ...row })),
    ledger: [],
    pairs: [],
    redemptions: [],
    coupons: DEFAULT_COUPONS.map((row) => ({
      ...row,
      expiresAt: couponExpiry(now),
      redemptionId: null,
    })),
    idem: [],
  }
}

function syncCatalog(store: StoreShape): void {
  for (const def of DEFAULT_REWARDS) {
    const row = store.rewards.find((item) => item.id === def.id)
    if (!row) {
      store.rewards.push({ ...def })
      continue
    }
    row.title = def.title
    row.tokenCost = def.tokenCost
  }
}

function hydrate(now = Date.now()): StoreShape {
  if (state) return state
  const store = storage()
  if (!store) {
    state = defaultStore(now)
    return state
  }
  try {
    const raw = store.getItem(STORE_KEY)
    if (raw) {
      state = JSON.parse(raw) as StoreShape
      syncCatalog(state)
      persist()
      return state
    }
  } catch {
    /* yeni depo */
  }
  state = defaultStore(now)
  return state
}

function requireStore(now = Date.now()): StoreShape {
  return hydrate(now)
}

function persist(): void {
  const saved = storage()
  if (!saved || !state) return
  saved.setItem(STORE_KEY, JSON.stringify(state))
}

function replay<T>(action: string, key: string): T | null {
  const hit = requireStore().idem.find((row) => row.action === action && row.key === key)
  return (hit?.response as T | undefined) ?? null
}

function remember(action: string, key: string, response: unknown): void {
  const rowStore = requireStore()
  if (!rowStore.idem.some((row) => row.action === action && row.key === key)) {
    rowStore.idem = [...rowStore.idem, { action, key, response }]
  }
}

export function resetDemoRewardsForTests(): void {
  state = defaultStore(Date.now())
  storage()?.removeItem(STORE_KEY)
}

export function demoRewardCountForTests(): number {
  return requireStore().ledger.filter(
    (row) => row.kind === 'park_earn' || row.kind === 'share_earn',
  ).length
}

export function creditDemoTokensForTests(userId: string, amount: number, now = Date.now()): void {
  const rowStore = requireStore(now)
  rowStore.ledger = [
    ...rowStore.ledger,
    {
      id: crypto.randomUUID(),
      userId,
      kind: 'reversal',
      amount,
      spotId: null,
      reservationId: null,
      redemptionId: null,
      counterpartyId: null,
      createdAt: new Date(now).toISOString(),
    },
  ]
  persist()
}

export function pairWouldBlockForTests(userA: string, userB: string, now = Date.now()): boolean {
  hydrate(now)
  const { low, high } = canonicalPair(userA, userB)
  return pairBlocked(low, high, now, requireStore(now))
}

export function demoIsAdmin(email: string | null | undefined, userId?: string): boolean {
  return demoIsAdminUser(email, userId)
}

export function listDemoRewardsRaw(): DemoReward[] {
  return [...requireStore().rewards]
}

export function listDemoRewardPairsForAbuse(): { low: string; high: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const pair of requireStore().pairs) {
    const key = `${pair.low}:${pair.high}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()].map(([key, count]) => {
    const [low, high] = key.split(':')
    return { low: low ?? '', high: high ?? '', count }
  })
}

export function adminReverseDemoLedgerById(ledgerId: string): string {
  const rowStore = requireStore()
  const row = rowStore.ledger.find((item) => item.id === ledgerId)
  if (!row || row.kind === 'reversal') throw new Error('işlem reddedildi')
  const reversed = rowStore.ledger.some(
    (item) =>
      item.kind === 'reversal' &&
      item.userId === row.userId &&
      item.amount === -row.amount &&
      item.redemptionId === row.redemptionId &&
      Date.parse(item.createdAt) > Date.parse(row.createdAt),
  )
  if (reversed) throw new Error('işlem reddedildi')
  const id = crypto.randomUUID()
  rowStore.ledger = [
    ...rowStore.ledger,
    {
      id,
      userId: row.userId,
      kind: 'reversal',
      amount: -row.amount,
      spotId: row.spotId,
      reservationId: row.reservationId,
      redemptionId: row.redemptionId,
      counterpartyId: row.counterpartyId,
      createdAt: new Date().toISOString(),
    },
  ]
  persist()
  return id
}

function balanceFor(userId: string, rowStore: StoreShape): number {
  return rowStore.ledger.filter((row) => row.userId === userId).reduce((sum, row) => sum + row.amount, 0)
}

function dailyEarnCount(userId: string, now: number, rowStore: StoreShape): number {
  const since = now - 86400000
  return rowStore.ledger.filter(
    (row) =>
      row.userId === userId &&
      (row.kind === 'park_earn' || row.kind === 'share_earn') &&
      Date.parse(row.createdAt) > since,
  ).length
}

function spotEarnExists(spotId: string, kind: LedgerKind, rowStore: StoreShape): boolean {
  return rowStore.ledger.some((row) => row.spotId === spotId && row.kind === kind)
}

function pairBlocked(low: string, high: string, now: number, rowStore: StoreShape): boolean {
  const since = now - PAIR_WINDOW_MS
  return rowStore.pairs.some(
    (row) => row.low === low && row.high === high && Date.parse(row.createdAt) > since,
  )
}

export function awardDemoArrivalRewards(
  parkerId: string,
  spotId: string,
  reservationId: string,
  now = Date.now(),
): number {
  const rowStore = requireStore(now)
  const spot = findDemoSpot(spotId)
  if (!spot || spot.ownerId === parkerId) throw new Error('işlem reddedildi')
  assertDemoUserActive(parkerId)
  assertDemoUserActive(spot.ownerId)

  const ownerId = spot.ownerId
  const { low, high } = canonicalPair(parkerId, ownerId)
  if (pairBlocked(low, high, now, rowStore)) throw new Error('işlem reddedildi')
  if (dailyEarnCount(parkerId, now, rowStore) >= DAILY_EARN_CAP) return 0
  if (dailyEarnCount(ownerId, now, rowStore) >= DAILY_EARN_CAP) return 0
  if (spotEarnExists(spotId, 'park_earn', rowStore) || spotEarnExists(spotId, 'share_earn', rowStore)) {
    throw new Error('işlem reddedildi')
  }

  const createdAt = new Date(now).toISOString()
  rowStore.ledger = [
    ...rowStore.ledger,
    {
      id: crypto.randomUUID(),
      userId: parkerId,
      kind: 'park_earn',
      amount: PARK_EARN,
      spotId,
      reservationId,
      redemptionId: null,
      counterpartyId: ownerId,
      createdAt,
    },
    {
      id: crypto.randomUUID(),
      userId: ownerId,
      kind: 'share_earn',
      amount: SHARE_EARN,
      spotId,
      reservationId,
      redemptionId: null,
      counterpartyId: parkerId,
      createdAt,
    },
  ]
  rowStore.pairs = [...rowStore.pairs, { low, high, spotId, createdAt }]
  persist()
  return PARK_EARN
}

export function listDemoRewards(now = Date.now()): DemoReward[] {
  return requireStore(now).rewards.filter(
    (row) => row.active && Date.parse(row.validUntil) > now && row.stock > 0,
  )
}

export function lookupDemoRedemptionRewardId(redemptionId: string | null): string | null {
  if (!redemptionId) return null
  return requireStore().redemptions.find((row) => row.id === redemptionId)?.rewardId ?? null
}

export function listDemoLedger(userId: string): DemoLedgerRow[] {
  return [...requireStore().ledger.filter((row) => row.userId === userId)].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  )
}

export function demoBalance(userId: string): number {
  return balanceFor(userId, requireStore())
}

export async function redeemDemoReward(
  userId: string,
  rewardId: string,
  idempotencyKey: string,
  now = Date.now(),
): Promise<{ redemptionId: string; couponCode: string }> {
  assertDemoUserActive(userId)
  const rowStore = requireStore(now)
  const cached = replay<{ redemptionId: string; couponCode: string }>('redeem_reward', idempotencyKey)
  if (cached) return cached

  const reward = rowStore.rewards.find((row) => row.id === rewardId)
  if (!reward || !reward.active || reward.stock <= 0 || Date.parse(reward.validUntil) <= now) {
    throw new Error('işlem reddedildi')
  }
  if (balanceFor(userId, rowStore) < reward.tokenCost) throw new Error('işlem reddedildi')

  const coupon = rowStore.coupons.find(
    (row) =>
      row.rewardId === rewardId &&
      row.redemptionId === null &&
      Date.parse(row.expiresAt) > now,
  )
  if (!coupon) throw new Error('işlem reddedildi')

  const redemptionId = crypto.randomUUID()
  reward.stock -= 1
  coupon.redemptionId = redemptionId

  rowStore.redemptions = [
    ...rowStore.redemptions,
    {
      id: redemptionId,
      userId,
      rewardId,
      tokenCost: reward.tokenCost,
      createdAt: new Date(now).toISOString(),
      refundedAt: null,
      couponCode: coupon.code,
      couponExpiresAt: coupon.expiresAt,
    },
  ]
  rowStore.ledger = [
    ...rowStore.ledger,
    {
      id: crypto.randomUUID(),
      userId,
      kind: 'reward_spend',
      amount: -reward.tokenCost,
      spotId: null,
      reservationId: null,
      redemptionId,
      counterpartyId: null,
      createdAt: new Date(now).toISOString(),
    },
  ]

  const response = { redemptionId, couponCode: coupon.code }
  remember('redeem_reward', idempotencyKey, response)
  persist()
  return response
}

export async function refundDemoRedemption(
  actorUserId: string,
  actorEmail: string | null | undefined,
  redemptionId: string,
  idempotencyKey: string,
  now = Date.now(),
): Promise<void> {
  const rowStore = requireStore(now)
  if (replay('refund_redemption', idempotencyKey)) return

  const row = rowStore.redemptions.find((item) => item.id === redemptionId)
  if (!row || row.refundedAt) throw new Error('işlem reddedildi')
  const isOwner = row.userId === actorUserId
  const isAdmin = demoIsAdmin(actorEmail)
  const expired = Date.parse(row.couponExpiresAt) <= now
  if (!isOwner && !isAdmin) throw new Error('işlem reddedildi')
  if (!expired && !isAdmin) throw new Error('işlem reddedildi')

  row.refundedAt = new Date(now).toISOString()
  const reward = rowStore.rewards.find((item) => item.id === row.rewardId)
  if (reward) reward.stock += 1
  const coupon = rowStore.coupons.find((item) => item.redemptionId === redemptionId)
  if (coupon) coupon.redemptionId = null

  rowStore.ledger = [
    ...rowStore.ledger,
    {
      id: crypto.randomUUID(),
      userId: row.userId,
      kind: 'reversal',
      amount: row.tokenCost,
      spotId: null,
      reservationId: null,
      redemptionId,
      counterpartyId: null,
      createdAt: new Date(now).toISOString(),
    },
  ]
  remember('refund_redemption', idempotencyKey, { ok: true })
  persist()
}

export async function adminRestockDemoReward(
  email: string | null | undefined,
  rewardId: string,
  amount: number,
  idempotencyKey: string,
): Promise<void> {
  const rowStore = requireStore()
  if (!demoIsAdmin(email)) throw new Error('işlem reddedildi')
  if (replay('admin_restock_reward', idempotencyKey)) return
  if (amount < 1 || amount > 500) throw new Error('işlem reddedildi')
  const reward = rowStore.rewards.find((row) => row.id === rewardId && row.active)
  if (!reward) throw new Error('işlem reddedildi')
  reward.stock += amount
  remember('admin_restock_reward', idempotencyKey, { ok: true })
  persist()
}