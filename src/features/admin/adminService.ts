import type { AbuseSignal, ReportQueueItem } from '@/features/admin/mockModeration'
import {
  adminCloseDemoSpot,
  adminReverseDemoLedger,
  adminSuspendDemoUser,
  fetchDemoModerationDashboard,
  listDemoAuditTail,
} from '@/features/admin/mockModeration'
import { demoIsAdminUser } from '@/features/admin/adminRole'
import { adminRestockDemoReward } from '@/features/rewards/mockRewards'
import { isDemoMode } from '@/features/auth/authService'
import { getSupabaseClient } from '@/lib/supabase'

export type ModerationDashboard = {
  reports: ReportQueueItem[]
  abuse: AbuseSignal[]
  rewards: { id: string; title: string; stock: number; tokenCost: number }[]
}

export async function fetchIsAdmin(email: string | null | undefined, userId?: string): Promise<boolean> {
  if (isDemoMode()) return demoIsAdminUser(email, userId)
  const supabase = getSupabaseClient()
  if (!supabase) return false
  const { data, error } = await supabase.rpc('is_app_admin')
  if (error) return false
  return Boolean(data)
}

export async function fetchModerationDashboard(): Promise<ModerationDashboard> {
  if (isDemoMode()) return fetchDemoModerationDashboard()
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { data, error } = await supabase.rpc('admin_get_moderation_dashboard')
  if (error) throw error
  const payload = data as ModerationDashboard
  return payload
}

export async function adminCloseSpot(
  actorId: string,
  email: string | null | undefined,
  spotId: string,
): Promise<void> {
  const key = crypto.randomUUID()
  if (isDemoMode()) {
    await adminCloseDemoSpot(actorId, email, spotId, key)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('admin_close_spot', {
    p_idempotency_key: key,
    p_spot_id: spotId,
  })
  if (error) throw error
}

export async function adminSuspendUser(
  actorId: string,
  email: string | null | undefined,
  targetId: string,
  reason: string,
): Promise<void> {
  const key = crypto.randomUUID()
  if (isDemoMode()) {
    await adminSuspendDemoUser(actorId, email, targetId, reason, key)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('admin_suspend_user', {
    p_idempotency_key: key,
    p_target_id: targetId,
    p_reason: reason,
  })
  if (error) throw error
}

export async function adminReverseLedger(
  actorId: string,
  email: string | null | undefined,
  ledgerId: string,
): Promise<void> {
  const key = crypto.randomUUID()
  if (isDemoMode()) {
    await adminReverseDemoLedger(actorId, email, ledgerId, key)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('admin_reverse_ledger', {
    p_idempotency_key: key,
    p_ledger_id: ledgerId,
  })
  if (error) throw error
}

export async function adminRestock(
  email: string | null | undefined,
  rewardId: string,
  amount: number,
): Promise<void> {
  const key = crypto.randomUUID()
  if (isDemoMode()) {
    await adminRestockDemoReward(email, rewardId, amount, key)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('admin_restock_reward', {
    p_idempotency_key: key,
    p_reward_id: rewardId,
    p_amount: amount,
  })
  if (error) throw error
}

export async function fetchRecentAudit(): Promise<
  { id: string; action: string; entity: string; createdAt: string }[]
> {
  if (isDemoMode()) {
    return listDemoAuditTail().map((row) => ({
      id: row.id,
      action: row.action,
      entity: row.entity,
      createdAt: row.createdAt,
    }))
  }
  return []
}