import { submitDemoSupport } from '@/features/admin/mockModeration'
import { isDemoMode } from '@/features/auth/authService'
import { getSupabaseClient } from '@/lib/supabase'

export async function submitSupportRequest(
  userId: string,
  subject: string,
  body: string,
): Promise<void> {
  const key = crypto.randomUUID()
  if (isDemoMode()) {
    await submitDemoSupport(userId, subject, body, key)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('işlem reddedildi')
  const { error } = await supabase.rpc('submit_support_request', {
    p_idempotency_key: key,
    p_subject: subject,
    p_body: body,
  })
  if (error) throw error
}