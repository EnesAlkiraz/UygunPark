import { useEffect, useState } from 'react'
import { demoIsAdminUser } from '@/features/admin/adminRole'
import { fetchIsAdmin } from '@/features/admin/adminService'
import { useAuth } from '@/hooks/useAuth'

export function useIsAdmin(): { admin: boolean; loading: boolean } {
  const { session, demo } = useAuth()
  const userId = session?.user.id
  const email = session?.user.email
  const demoAdmin = Boolean(demo && userId && demoIsAdminUser(email, userId))
  const [remoteAdmin, setRemoteAdmin] = useState(false)
  const [remoteReady, setRemoteReady] = useState(!userId)

  useEffect(() => {
    if (!userId || demo) return
    let active = true
    void fetchIsAdmin(email, userId)
      .then((value) => {
        if (active) setRemoteAdmin(value)
      })
      .catch(() => {
        if (active) setRemoteAdmin(false)
      })
      .finally(() => {
        if (active) setRemoteReady(true)
      })
    return () => {
      active = false
    }
  }, [userId, email, demo])

  if (!userId) {
    return { admin: false, loading: false }
  }
  if (demo) {
    return { admin: demoAdmin, loading: false }
  }
  return { admin: remoteAdmin, loading: !remoteReady }
}