import { createContext } from 'react'
import type { AuthSession, Profile, ProfileDraft } from '@/types'

export type AuthContextValue = {
  loading: boolean
  demo: boolean
  session: AuthSession | null
  profile: Profile | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: { email: string; password: string; declaredAdult: boolean }) => Promise<{
    needsEmailVerification: boolean
    hasSession: boolean
  }>
  signOut: () => Promise<void>
  refreshSession: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string, email?: string) => Promise<void>
  resendVerification: (email: string) => Promise<void>
  verifyEmailDemo: (email: string) => Promise<void>
  saveProfile: (draft: ProfileDraft) => Promise<void>
  requestAccountDeletion: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
