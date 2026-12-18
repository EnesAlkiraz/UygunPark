const STORE_KEY = 'uygunpark.demo.moderation'

type Slice = {
  suspended: Record<string, string>
  userCreatedAt: Record<string, string>
}

let slice: Slice | null = null

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function readFullStore(): Record<string, unknown> {
  const store = storage()
  if (!store) return {}
  try {
    const raw = store.getItem(STORE_KEY)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function writeSlice(next: Slice): void {
  slice = next
  const store = storage()
  if (!store) return
  const full = readFullStore()
  store.setItem(STORE_KEY, JSON.stringify({ ...full, suspended: next.suspended, userCreatedAt: next.userCreatedAt }))
}

function hydrate(): Slice {
  if (slice) return slice
  const full = readFullStore()
  slice = {
    suspended: (full.suspended as Record<string, string> | undefined) ?? {},
    userCreatedAt: (full.userCreatedAt as Record<string, string> | undefined) ?? {},
  }
  return slice
}

export function resetDemoUserStateForTests(): void {
  slice = { suspended: {}, userCreatedAt: {} }
}

export function registerDemoUserCreated(userId: string, createdAt: string): void {
  const row = hydrate()
  if (!row.userCreatedAt[userId]) {
    writeSlice({ ...row, userCreatedAt: { ...row.userCreatedAt, [userId]: createdAt } })
  }
}

export function assertDemoUserActive(userId: string): void {
  if (hydrate().suspended[userId]) throw new Error('işlem reddedildi')
}

export function isDemoUserSuspended(userId: string): boolean {
  return Boolean(hydrate().suspended[userId])
}

export function markDemoUserSuspended(userId: string, at: string): void {
  const row = hydrate()
  writeSlice({ ...row, suspended: { ...row.suspended, [userId]: at } })
}

export function countDemoUsersCreatedSince(sinceMs: number): number {
  const now = Date.now()
  return Object.values(hydrate().userCreatedAt).filter((ts) => Date.parse(ts) > now - sinceMs).length
}