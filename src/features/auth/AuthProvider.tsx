import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import {
  getSession,
  isDemoMode,
  loadProfile,
  refreshSession as refreshAuthSession,
  requestAccountDeletion as requestDeletion,
  requestPasswordReset as requestReset,
  resendVerification as resendEmail,
  saveProfile as persistProfile,
  signIn as signInWithPassword,
  signOut as signOutSession,
  signUp as registerUser,
  subscribeAuth,
  updatePassword as persistPassword,
  verifyEmailDemo as confirmDemoEmail,
} from '@/features/auth/authService'
import type { AuthSession, Profile, ProfileDraft } from '@/types'

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<AuthSession | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const demo = isDemoMode()

  const applySession = useCallback(async (next: AuthSession | null) => {
    setSession(next)
    if (!next) {
      setProfile(null)
      return
    }
    const loaded = await loadProfile(next.user.id)
    setProfile(loaded)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function boot(): Promise<void> {
      try {
        const current = await getSession()
        if (cancelled) return
        await applySession(current)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void boot()
    const unsubscribe = subscribeAuth((next) => {
      void applySession(next)
    })

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshAuthSession()
          .then((next) => {
            if (!cancelled && next) void applySession(next)
          })
          .catch(() => undefined)
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [applySession])

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      demo,
      session,
      profile,
      signIn: async (email, password) => {
        const next = await signInWithPassword(email, password)
        await applySession(next)
      },
      signUp: async (input) => {
        const result = await registerUser(input)
        if (result.session) await applySession(result.session)
        return {
          needsEmailVerification: result.needsEmailVerification && !result.session,
          hasSession: Boolean(result.session),
        }
      },
      signOut: async () => {
        await signOutSession()
        await applySession(null)
      },
      refreshSession: async () => {
        const next = await refreshAuthSession()
        await applySession(next)
      },
      requestPasswordReset: requestReset,
      updatePassword: persistPassword,
      resendVerification: resendEmail,
      verifyEmailDemo: async (email) => {
        const next = await confirmDemoEmail(email)
        await applySession(next)
      },
      saveProfile: async (draft: ProfileDraft) => {
        if (!session) throw new Error('oturum gerekli')
        const next = await persistProfile(session.user.id, draft)
        setProfile(next)
      },
      requestAccountDeletion: async () => {
        if (!session) throw new Error('oturum gerekli')
        await requestDeletion(session.user.id)
        await applySession(null)
      },
    }),
    [applySession, demo, loading, profile, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
