import { isDemoMode } from '@/features/auth/authService'
import { getSupabaseClient } from '@/lib/supabase'

export function subscribeParkingSpotChanges(onChange: () => void): () => void {
  if (isDemoMode()) return () => undefined
  const supabase = getSupabaseClient()
  if (!supabase) return () => undefined

  let closed = false
  const channel = supabase
    .channel('parking-spots-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'parking_spots' },
      () => {
        if (!closed) onChange()
      },
    )
    .subscribe((status) => {
      if (closed) return
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        onChange()
      }
    })

  return () => {
    closed = true
    void supabase.removeChannel(channel)
  }
}
