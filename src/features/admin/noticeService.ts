import { dismissDemoNotice, listDemoNotices, type DemoNotice } from '@/features/admin/mockModeration'
import { isDemoMode } from '@/features/auth/authService'
import { getSupabaseClient } from '@/lib/supabase'

export type UserNotice = {
  id: string
  message: string
  severity: 'info' | 'warn'
}

export async function fetchUserNotices(userId: string): Promise<UserNotice[]> {
  if (isDemoMode()) {
    return listDemoNotices(userId).map((row: DemoNotice) => ({
      id: row.id,
      message: row.message,
      severity: row.severity,
    }))
  }
  const supabase = getSupabaseClient()
  if (!supabase) return []
  const { data, error } = await supabase.rpc('list_user_notices')
  if (error || !data) return []
  return (data as { id: string; message: string; severity: 'info' | 'warn' }[]).map((row) => ({
    id: row.id,
    message: row.message,
    severity: row.severity,
  }))
}

export async function dismissNotice(userId: string, noticeId: string): Promise<void> {
  if (isDemoMode()) {
    dismissDemoNotice(userId, noticeId)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('dismiss_user_notice', { p_notice_id: noticeId })
  if (error) throw error
}