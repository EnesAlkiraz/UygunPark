import { demoIsAdminUser } from '@/features/admin/adminRole'
import {
  assertDemoUserActive,
  countDemoUsersCreatedSince,
  isDemoUserSuspended,
  markDemoUserSuspended,
  registerDemoUserCreated,
} from '@/features/admin/demoUserState'
import {
  adminReverseDemoLedgerById,
  listDemoRewardPairsForAbuse,
  listDemoRewardsRaw,
} from '@/features/rewards/mockRewards'
import { adminCloseDemoSpotById, listDemoReportQueueRows } from '@/features/spots/mockSpots'

const STORE_KEY = 'uygunpark.demo.moderation'

export type DemoAuditRow = {
  id: string
  actorId: string
  action: string
  entity: string
  entityId: string | null
  createdAt: string
}

export type DemoNotice = {
  id: string
  userId: string
  message: string
  severity: 'info' | 'warn'
  dismissedAt: string | null
  createdAt: string
}

export type AbuseSignal = {
  signal: string
  detailA: string | null
  detailB: string | null
  metric: number
}

export type ReportQueueItem = {
  spotId: string
  ownerId: string
  status: string
  reportCount: number
}

type ModStore = {
  audit: DemoAuditRow[]
  support: { id: string; userId: string; subject: string; body: string; createdAt: string }[]
  notices: DemoNotice[]
  idem: { action: string; key: string }[]
}

let state: ModStore | null = null

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

function defaultStore(): ModStore {
  return { audit: [], support: [], notices: [], idem: [] }
}

function hydrate(): ModStore {
  if (state) return state
  const store = storage()
  if (!store) {
    state = defaultStore()
    return state
  }
  try {
    const raw = store.getItem(STORE_KEY)
    if (raw) {
      state = JSON.parse(raw) as ModStore
      return state
    }
  } catch {
    /* yeni */
  }
  state = defaultStore()
  return state
}

function persist(): void {
  const saved = storage()
  if (!saved || !state) return
  let extra: Record<string, unknown> = {}
  try {
    const raw = saved.getItem(STORE_KEY)
    if (raw) extra = JSON.parse(raw) as Record<string, unknown>
  } catch {
    extra = {}
  }
  saved.setItem(
    STORE_KEY,
    JSON.stringify({
      ...extra,
      audit: state.audit,
      support: state.support,
      notices: state.notices,
      idem: state.idem,
    }),
  )
}

function idemSeen(action: string, key: string): boolean {
  const row = hydrate()
  return row.idem.some((item) => item.action === action && item.key === key)
}

function idemRemember(action: string, key: string): void {
  const row = hydrate()
  if (!row.idem.some((item) => item.action === action && item.key === key)) {
    row.idem = [...row.idem, { action, key }]
    persist()
  }
}

export function resetDemoModerationForTests(): void {
  state = defaultStore()
  storage()?.removeItem(STORE_KEY)
}

export { demoIsAdminUser } from '@/features/admin/adminRole'
export { assertDemoUserActive, isDemoUserSuspended, registerDemoUserCreated }

function pushAudit(actorId: string, action: string, entity: string, entityId: string | null): void {
  const row = hydrate()
  row.audit = [
    ...row.audit,
    {
      id: crypto.randomUUID(),
      actorId,
      action,
      entity,
      entityId,
      createdAt: new Date().toISOString(),
    },
  ]
  persist()
}

export function listDemoNotices(userId: string): DemoNotice[] {
  return hydrate().notices.filter((item) => item.userId === userId && !item.dismissedAt)
}

export function dismissDemoNotice(userId: string, noticeId: string): void {
  const row = hydrate()
  row.notices = row.notices.map((item) =>
    item.id === noticeId && item.userId === userId && !item.dismissedAt
      ? { ...item, dismissedAt: new Date().toISOString() }
      : item,
  )
  persist()
}

export async function submitDemoSupport(
  userId: string,
  subject: string,
  body: string,
  idempotencyKey: string,
): Promise<void> {
  assertDemoUserActive(userId)
  if (idemSeen('submit_support_request', idempotencyKey)) return
  if (subject.length < 3 || body.length < 10) throw new Error('işlem reddedildi')
  const id = crypto.randomUUID()
  const row = hydrate()
  row.support = [...row.support, { id, userId, subject, body, createdAt: new Date().toISOString() }]
  pushAudit(userId, 'support_submitted', 'support_requests', id)
  idemRemember('submit_support_request', idempotencyKey)
  persist()
}

export function fetchDemoModerationDashboard(): {
  reports: ReportQueueItem[]
  abuse: AbuseSignal[]
  rewards: { id: string; title: string; stock: number; tokenCost: number }[]
} {
  const reports = listDemoReportQueueRows()
  const abuse = computeDemoAbuseSignals()
  const rewards = listDemoRewardsRaw().map((item) => ({
    id: item.id,
    title: item.title,
    stock: item.stock,
    tokenCost: item.tokenCost,
  }))
  return { reports, abuse, rewards }
}

function computeDemoAbuseSignals(): AbuseSignal[] {
  const out: AbuseSignal[] = []
  for (const { low, high, count } of listDemoRewardPairsForAbuse()) {
    if (count >= 3) {
      out.push({ signal: 'repeat_pair', detailA: low, detailB: high, metric: count })
    }
  }
  const young = countDemoUsersCreatedSince(86400000)
  if (young >= 5) {
    out.push({ signal: 'new_accounts', detailA: null, detailB: null, metric: young })
  }
  return out
}

export async function adminCloseDemoSpot(
  actorId: string,
  email: string | null | undefined,
  spotId: string,
  idempotencyKey: string,
): Promise<void> {
  if (!demoIsAdminUser(email, actorId)) throw new Error('işlem reddedildi')
  if (idemSeen('admin_close_spot', idempotencyKey)) return
  adminCloseDemoSpotById(spotId)
  pushAudit(actorId, 'spot_admin_closed', 'parking_spots', spotId)
  idemRemember('admin_close_spot', idempotencyKey)
}

export async function adminSuspendDemoUser(
  actorId: string,
  email: string | null | undefined,
  targetId: string,
  reason: string,
  idempotencyKey: string,
): Promise<void> {
  if (!demoIsAdminUser(email, actorId) || actorId === targetId) throw new Error('işlem reddedildi')
  if (idemSeen('admin_suspend_user', idempotencyKey)) return
  if (reason.length < 3) throw new Error('işlem reddedildi')
  const row = hydrate()
  if (isDemoUserSuspended(targetId)) throw new Error('işlem reddedildi')
  markDemoUserSuspended(targetId, new Date().toISOString())
  row.notices = [
    ...row.notices,
    {
      id: crypto.randomUUID(),
      userId: targetId,
      message: `Hesabınız askıya alındı: ${reason.slice(0, 120)}`,
      severity: 'warn',
      dismissedAt: null,
      createdAt: new Date().toISOString(),
    },
  ]
  pushAudit(actorId, 'user_suspended', 'profiles', targetId)
  idemRemember('admin_suspend_user', idempotencyKey)
  persist()
}

export async function adminReverseDemoLedger(
  actorId: string,
  email: string | null | undefined,
  ledgerId: string,
  idempotencyKey: string,
): Promise<void> {
  if (!demoIsAdminUser(email, actorId)) throw new Error('işlem reddedildi')
  if (idemSeen('admin_reverse_ledger', idempotencyKey)) return
  const reversalId = adminReverseDemoLedgerById(ledgerId)
  pushAudit(actorId, 'ledger_reversed', 'token_ledger', reversalId)
  idemRemember('admin_reverse_ledger', idempotencyKey)
}

export function listDemoAuditTail(limit = 15): DemoAuditRow[] {
  return [...hydrate().audit].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, limit)
}