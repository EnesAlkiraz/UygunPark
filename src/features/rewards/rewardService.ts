import { isDemoMode } from '@/features/auth/authService'
import {
  adminRestockDemoReward,
  demoBalance,
  listDemoLedger,
  listDemoRewards,
  lookupDemoRedemptionRewardId,
  redeemDemoReward,
  refundDemoRedemption,
  type DemoLedgerRow,
  type DemoReward,
} from '@/features/rewards/mockRewards'
import { ledgerDescription, ledgerKindLabel, type LedgerKind } from '@/features/rewards/tokenRules'
import { getSupabaseClient } from '@/lib/supabase'

export type RewardCatalogItem = {
  id: string
  title: string
  tokenCost: number
  stock: number
  validUntil: string | null
}

export type LedgerItem = {
  id: string
  kind: LedgerKind
  kindLabel: string
  description: string
  amount: number
  spotId: string | null
  createdAt: string
}

function mapDemoLedger(rows: DemoLedgerRow[], rewards: DemoReward[]): LedgerItem[] {
  const titles = new Map(rewards.map((row) => [row.id, row.title]))
  return rows.map((row) => {
    const rewardId = lookupDemoRedemptionRewardId(row.redemptionId)
    const rewardTitle = rewardId ? titles.get(rewardId) : null
    return {
      id: row.id,
      kind: row.kind,
      kindLabel: ledgerKindLabel(row.kind),
      description: ledgerDescription(row.kind, row.spotId, rewardTitle),
      amount: row.amount,
      spotId: row.spotId,
      createdAt: row.createdAt,
    }
  })
}

export async function fetchRewardCatalog(): Promise<RewardCatalogItem[]> {
  if (isDemoMode()) {
    return listDemoRewards().map((row) => ({
      id: row.id,
      title: row.title,
      tokenCost: row.tokenCost,
      stock: row.stock,
      validUntil: row.validUntil,
    }))
  }
  const supabase = getSupabaseClient()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('rewards')
    .select('id, title, token_cost, stock, valid_until')
    .eq('active', true)
    .gt('stock', 0)
  if (error || !data) throw new Error('Ödüller yüklenemedi.')
  return (
    data as { id: string; title: string; token_cost: number; stock: number; valid_until: string | null }[]
  ).map((row) => ({
    id: row.id,
    title: row.title,
    tokenCost: row.token_cost,
    stock: row.stock,
    validUntil: row.valid_until,
  }))
}

export async function fetchTokenBalance(userId: string): Promise<number> {
  if (isDemoMode()) return demoBalance(userId)
  const supabase = getSupabaseClient()
  if (!supabase) return 0
  const { data, error } = await supabase.from('token_ledger').select('amount').eq('user_id', userId)
  if (error || !data) throw new Error('Bakiye okunamadı.')
  return (data as { amount: number }[]).reduce((sum, row) => sum + row.amount, 0)
}

export async function fetchLedger(userId: string): Promise<LedgerItem[]> {
  if (isDemoMode()) {
    const rewards = listDemoRewards()
    return mapDemoLedger(listDemoLedger(userId), rewards)
  }
  const supabase = getSupabaseClient()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('token_ledger')
    .select('id, kind, amount, spot_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error || !data) throw new Error('Hareketler yüklenemedi.')
  return (
    data as {
      id: string
      kind: LedgerKind
      amount: number
      spot_id: string | null
      created_at: string
    }[]
  ).map((row) => ({
    id: row.id,
    kind: row.kind,
    kindLabel: ledgerKindLabel(row.kind),
    description: ledgerDescription(row.kind, row.spot_id),
    amount: row.amount,
    spotId: row.spot_id,
    createdAt: row.created_at,
  }))
}

export async function redeemReward(userId: string, rewardId: string): Promise<{ couponCode: string }> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    const result = await redeemDemoReward(userId, rewardId, idempotencyKey)
    return { couponCode: result.couponCode }
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { data, error } = await supabase.rpc('redeem_reward', {
    p_idempotency_key: idempotencyKey,
    p_reward_id: rewardId,
  })
  if (error) throw new Error('Kupon alınamadı.')
  const payload = data as { coupon_code?: string }
  if (!payload?.coupon_code) throw new Error('Kupon alınamadı.')
  return { couponCode: payload.coupon_code }
}

export async function refundRedemption(
  userId: string,
  email: string | null | undefined,
  redemptionId: string,
): Promise<void> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await refundDemoRedemption(userId, email, redemptionId, idempotencyKey)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { error } = await supabase.rpc('refund_redemption', {
    p_idempotency_key: idempotencyKey,
    p_redemption_id: redemptionId,
  })
  if (error) throw new Error('İade yapılamadı.')
}

export async function adminRestockReward(
  email: string | null | undefined,
  rewardId: string,
  amount: number,
): Promise<void> {
  const idempotencyKey = crypto.randomUUID()
  if (isDemoMode()) {
    await adminRestockDemoReward(email, rewardId, amount, idempotencyKey)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase yapılandırılmadı.')
  const { error } = await supabase.rpc('admin_restock_reward', {
    p_idempotency_key: idempotencyKey,
    p_reward_id: rewardId,
    p_amount: amount,
  })
  if (error) throw new Error('Stok eklenemedi.')
}