import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readPublicEnv } from '@/lib/env'

let cached: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  const env = readPublicEnv()
  if (!env.configured || env.supabaseUrl === null || env.publishableKey === null) {
    return null
  }

  if (!cached) {
    cached = createClient(env.supabaseUrl, env.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }

  return cached
}
