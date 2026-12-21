import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_ID } from '@/features/admin/constants'
import { registerDemoUserCreated } from '@/features/admin/demoUserState'
import { CONSENT_VERSIONS } from '@/features/auth/constants'
import { normalizeVehicleClass } from '@/constants/vehicleTypes'
import {
  DEFAULT_DOOR_CLEARANCE,
  type AuthSession,
  type ConsentRecord,
  type Profile,
  type ProfileDraft,
  type VehicleClass,
} from '@/types'

const USERS_KEY = 'uygunpark.demo.users'
const SESSION_KEY = 'uygunpark.demo.session'
const SESSION_MS = 60 * 60 * 1000

type DemoUser = {
  id: string
  email: string
  passwordHash: string
  emailVerified: boolean
  displayName: string | null
  declaredAdult: boolean
  vehicleClass: VehicleClass | null
  doorClearance: Profile['doorClearance']
  deletionRequested: boolean
  consents: ConsentRecord[]
  resetToken: string | null
}

type DemoSession = {
  userId: string
  expiresAt: string
}

type Listener = (session: AuthSession | null) => void

const listeners = new Set<Listener>()
let hydrated = false
let users: DemoUser[] = []
let session: DemoSession | null = null

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true
  const store = storage()
  if (!store) return
  const rawUsers = store.getItem(USERS_KEY)
  const rawSession = store.getItem(SESSION_KEY)
  try {
    if (rawUsers) {
      users = (JSON.parse(rawUsers) as DemoUser[]).map((user) => ({
        ...user,
        vehicleClass: normalizeVehicleClass(user.vehicleClass),
      }))
    }
    if (rawSession) session = JSON.parse(rawSession) as DemoSession
  } catch {
    users = []
    session = null
  }
}

function persist(): void {
  const store = storage()
  if (!store) return
  store.setItem(USERS_KEY, JSON.stringify(users))
  if (session) store.setItem(SESSION_KEY, JSON.stringify(session))
  else store.removeItem(SESSION_KEY)
}

function emit(next: AuthSession | null): void {
  for (const listener of listeners) listener(next)
}

async function hashPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(password)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function toSession(user: DemoUser, expiresAt: string): AuthSession {
  return {
    user: {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
    },
    expiresAt,
  }
}

function toProfile(user: DemoUser): Profile {
  return {
    id: user.id,
    displayName: user.displayName,
    declaredAdult: user.declaredAdult,
    vehicleClass: user.vehicleClass,
    doorClearance: user.doorClearance,
    consents: user.consents,
    deletionRequested: user.deletionRequested,
  }
}

function requireFreshSession(): DemoUser {
  hydrate()
  if (!session || Date.parse(session.expiresAt) <= Date.now()) {
    session = null
    persist()
    throw new Error('oturum gerekli')
  }
  const user = users.find((item) => item.id === session?.userId)
  if (!user || user.deletionRequested) {
    session = null
    persist()
    throw new Error('oturum gerekli')
  }
  return user
}

export function subscribeMockAuth(listener: Listener): () => void {
  hydrate()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export async function mockGetSession(): Promise<AuthSession | null> {
  hydrate()
  const current = session
  if (!current || Date.parse(current.expiresAt) <= Date.now()) {
    session = null
    persist()
    return null
  }
  const user = users.find((item) => item.id === current.userId)
  if (!user || user.deletionRequested) {
    session = null
    persist()
    return null
  }
  return toSession(user, current.expiresAt)
}

export async function mockRefreshSession(): Promise<AuthSession | null> {
  const user = requireFreshSession()
  session = { userId: user.id, expiresAt: new Date(Date.now() + SESSION_MS).toISOString() }
  persist()
  const next = toSession(user, session.expiresAt)
  emit(next)
  return next
}

async function ensureDemoAdminAccount(): Promise<void> {
  hydrate()
  if (users.some((item) => item.email === DEMO_ADMIN_EMAIL)) return
  users = [
    ...users,
    {
      id: DEMO_ADMIN_ID,
      email: DEMO_ADMIN_EMAIL,
      passwordHash: await hashPassword('12345678'),
      emailVerified: true,
      displayName: 'Yönetici',
      declaredAdult: true,
      vehicleClass: 'car',
      doorClearance: DEFAULT_DOOR_CLEARANCE,
      deletionRequested: false,
      consents: [
        { documentKey: 'aydinlatma', documentVersion: CONSENT_VERSIONS.aydinlatma },
        { documentKey: 'kullanim', documentVersion: CONSENT_VERSIONS.kullanim },
      ],
      resetToken: null,
    },
  ]
  registerDemoUserCreated(DEMO_ADMIN_ID, new Date().toISOString())
  persist()
}

export async function mockSignIn(email: string, password: string): Promise<AuthSession> {
  hydrate()
  if (email.toLowerCase() === DEMO_ADMIN_EMAIL) {
    await ensureDemoAdminAccount()
  }
  const user = users.find((item) => item.email === email)
  if (!user || user.passwordHash !== (await hashPassword(password))) {
    throw new Error('invalid login')
  }
  if (!user.emailVerified) {
    throw new Error('email not confirmed')
  }
  if (user.deletionRequested) {
    throw new Error('invalid login')
  }
  session = { userId: user.id, expiresAt: new Date(Date.now() + SESSION_MS).toISOString() }
  persist()
  const next = toSession(user, session.expiresAt)
  emit(next)
  return next
}

export async function mockSignUp(input: {
  email: string
  password: string
  declaredAdult: boolean
}): Promise<{ session: AuthSession | null; needsEmailVerification: boolean }> {
  hydrate()
  if (users.some((item) => item.email === input.email)) {
    throw new Error('already registered')
  }
  const user: DemoUser = {
    id: crypto.randomUUID(),
    email: input.email,
    passwordHash: await hashPassword(input.password),
    emailVerified: false,
    displayName: null,
    declaredAdult: input.declaredAdult,
    vehicleClass: null,
    doorClearance: DEFAULT_DOOR_CLEARANCE,
    deletionRequested: false,
    consents: [
      { documentKey: 'aydinlatma', documentVersion: CONSENT_VERSIONS.aydinlatma },
      { documentKey: 'kullanim', documentVersion: CONSENT_VERSIONS.kullanim },
    ],
    resetToken: null,
  }
  users = [...users, user]
  registerDemoUserCreated(user.id, new Date().toISOString())
  persist()
  return { session: null, needsEmailVerification: true }
}

export async function mockSignOut(): Promise<void> {
  hydrate()
  session = null
  persist()
  emit(null)
}

export async function mockRequestPasswordReset(email: string): Promise<void> {
  hydrate()
  const user = users.find((item) => item.email === email)
  if (!user) return
  user.resetToken = crypto.randomUUID()
  persist()
}

export async function mockUpdatePassword(email: string | undefined, password: string): Promise<void> {
  hydrate()
  const current = session ? users.find((item) => item.id === session?.userId) : null
  const user = current ?? users.find((item) => item.email === email && item.resetToken)
  if (!user) {
    throw new Error('oturum gerekli')
  }
  user.passwordHash = await hashPassword(password)
  user.resetToken = null
  persist()
}

export async function mockResendVerification(email: string): Promise<void> {
  hydrate()
  const user = users.find((item) => item.email === email)
  if (!user || user.emailVerified) return
}

export async function mockVerifyEmail(email: string): Promise<AuthSession> {
  hydrate()
  const user = users.find((item) => item.email === email)
  if (!user) {
    throw new Error('invalid login')
  }
  user.emailVerified = true
  session = { userId: user.id, expiresAt: new Date(Date.now() + SESSION_MS).toISOString() }
  persist()
  const next = toSession(user, session.expiresAt)
  emit(next)
  return next
}

export async function mockLoadProfile(userId: string): Promise<Profile> {
  hydrate()
  const user = users.find((item) => item.id === userId)
  if (!user) {
    throw new Error('oturum gerekli')
  }
  return toProfile(user)
}

export async function mockSaveProfile(userId: string, draft: ProfileDraft): Promise<Profile> {
  const user = requireFreshSession()
  if (user.id !== userId) {
    throw new Error('işlem reddedildi')
  }
  user.displayName = draft.displayName
  user.declaredAdult = draft.declaredAdult
  user.vehicleClass = draft.vehicleClass
  user.doorClearance = draft.doorClearance
  persist()
  return toProfile(user)
}

export async function mockRequestDeletion(userId: string): Promise<void> {
  const user = requireFreshSession()
  if (user.id !== userId) {
    throw new Error('işlem reddedildi')
  }
  user.displayName = 'Anonim'
  user.vehicleClass = null
  user.deletionRequested = true
  user.consents = []
  session = null
  persist()
  emit(null)
}

export function resetMockAuthForTests(): void {
  hydrated = true
  users = []
  session = null
  listeners.clear()
}
