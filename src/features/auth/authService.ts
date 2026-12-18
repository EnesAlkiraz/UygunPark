import { clearLoginAttempts, registerLoginAttempt } from '@/features/auth/loginGuard'
import {
  mockGetSession,
  mockLoadProfile,
  mockRefreshSession,
  mockRequestDeletion,
  mockRequestPasswordReset,
  mockResendVerification,
  mockSaveProfile,
  mockSignIn,
  mockSignOut,
  mockSignUp,
  mockUpdatePassword,
  mockVerifyEmail,
  subscribeMockAuth,
} from '@/features/auth/mockAuth'
import {
  subscribeSupabaseAuth,
  supabaseGetSession,
  supabaseLoadProfile,
  supabaseRefreshSession,
  supabaseRequestDeletion,
  supabaseRequestPasswordReset,
  supabaseResendVerification,
  supabaseSaveProfile,
  supabaseSignIn,
  supabaseSignOut,
  supabaseSignUp,
  supabaseUpdatePassword,
} from '@/features/auth/supabaseAuth'
import { readPublicEnv } from '@/lib/env'
import type { AuthSession, Profile, ProfileDraft } from '@/types'

export function isDemoMode(): boolean {
  return !readPublicEnv().configured
}

export function subscribeAuth(listener: (session: AuthSession | null) => void): () => void {
  return isDemoMode() ? subscribeMockAuth(listener) : subscribeSupabaseAuth(listener)
}

export function getSession(): Promise<AuthSession | null> {
  return isDemoMode() ? mockGetSession() : supabaseGetSession()
}

export function refreshSession(): Promise<AuthSession | null> {
  return isDemoMode() ? mockRefreshSession() : supabaseRefreshSession()
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  if (!registerLoginAttempt(email)) {
    throw new Error('too many')
  }
  const session = isDemoMode() ? await mockSignIn(email, password) : await supabaseSignIn(email, password)
  clearLoginAttempts(email)
  return session
}

export function signUp(input: {
  email: string
  password: string
  declaredAdult: boolean
}): Promise<{ session: AuthSession | null; needsEmailVerification: boolean }> {
  return isDemoMode() ? mockSignUp(input) : supabaseSignUp(input)
}

export function signOut(): Promise<void> {
  return isDemoMode() ? mockSignOut() : supabaseSignOut()
}

export function requestPasswordReset(email: string): Promise<void> {
  return isDemoMode() ? mockRequestPasswordReset(email) : supabaseRequestPasswordReset(email)
}

export function updatePassword(password: string, email?: string): Promise<void> {
  return isDemoMode() ? mockUpdatePassword(email, password) : supabaseUpdatePassword(password)
}

export function resendVerification(email: string): Promise<void> {
  return isDemoMode() ? mockResendVerification(email) : supabaseResendVerification(email)
}

export function verifyEmailDemo(email: string): Promise<AuthSession> {
  if (!isDemoMode()) {
    throw new Error('Bu işlem yalnız demo oturumunda var.')
  }
  return mockVerifyEmail(email)
}

export function loadProfile(userId: string): Promise<Profile> {
  return isDemoMode() ? mockLoadProfile(userId) : supabaseLoadProfile(userId)
}

export function saveProfile(userId: string, draft: ProfileDraft): Promise<Profile> {
  return isDemoMode() ? mockSaveProfile(userId, draft) : supabaseSaveProfile(userId, draft)
}

export function requestAccountDeletion(userId: string): Promise<void> {
  return isDemoMode() ? mockRequestDeletion(userId) : supabaseRequestDeletion(userId)
}
