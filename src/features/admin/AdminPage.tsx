import { useEffect, useState } from 'react'
import { NEGATIVE_BALANCE_RULE } from '@/features/admin/constants'
import {
  adminCloseSpot,
  adminRestock,
  adminReverseLedger,
  adminSuspendUser,
  fetchModerationDashboard,
  fetchRecentAudit,
  type ModerationDashboard,
} from '@/features/admin/adminService'
import { listDemoLedger } from '@/features/rewards/mockRewards'
import { isDemoMode } from '@/features/auth/authService'
import { fetchLedger } from '@/features/rewards/rewardService'
import { FormNotice } from '@/components/FormNotice'
import { buttonClass, Screen, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function AdminPage() {
  const { session } = useAuth()
  const actorId = session?.user.id ?? ''
  const email = session?.user.email

  const [dash, setDash] = useState<ModerationDashboard | null>(null)
  const [audit, setAudit] = useState<{ id: string; action: string; entity: string; createdAt: string }[]>([])
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [suspendTarget, setSuspendTarget] = useState('')
  const [suspendReason, setSuspendReason] = useState('')
  const [restockReward, setRestockReward] = useState('')
  const [restockAmount, setRestockAmount] = useState('1')
  const [ledgerUser, setLedgerUser] = useState('')
  const [ledgerRows, setLedgerRows] = useState<{ id: string; kind: string; amount: number }[]>([])

  async function reload(): Promise<void> {
    const [nextDash, nextAudit] = await Promise.all([fetchModerationDashboard(), fetchRecentAudit()])
    setDash(nextDash)
    setAudit(nextAudit)
    if (!restockReward && nextDash.rewards[0]) setRestockReward(nextDash.rewards[0].id)
  }

  useEffect(() => {
    if (!actorId) return
    void Promise.all([fetchModerationDashboard(), fetchRecentAudit()])
      .then(([nextDash, nextAudit]) => {
        setDash(nextDash)
        setAudit(nextAudit)
        if (nextDash.rewards[0]) {
          setRestockReward((current) => current || nextDash.rewards[0].id)
        }
      })
      .catch(() => setStatus(errorStatus('Yönetim verisi yüklenemedi.')))
  }, [actorId])

  async function onCloseSpot(spotId: string): Promise<void> {
    setStatus(loadingStatus)
    try {
      await adminCloseSpot(actorId, email, spotId)
      await reload()
      setStatus(successStatus('İlan kaldırıldı.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function onSuspend(): Promise<void> {
    setStatus(loadingStatus)
    try {
      await adminSuspendUser(actorId, email, suspendTarget.trim(), suspendReason.trim())
      await reload()
      setStatus(successStatus('Kullanıcı askıya alındı.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function onRestock(): Promise<void> {
    const amount = Number.parseInt(restockAmount, 10)
    if (!restockReward || !Number.isFinite(amount)) return
    setStatus(loadingStatus)
    try {
      await adminRestock(email, restockReward, amount)
      await reload()
      setStatus(successStatus('Stok güncellendi.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function loadLedger(): Promise<void> {
    const userId = ledgerUser.trim()
    if (!userId) return
    const rows = isDemoMode()
      ? listDemoLedger(userId).map((row) => ({ id: row.id, kind: row.kind, amount: row.amount }))
      : (await fetchLedger(userId)).map((row) => ({ id: row.id, kind: row.kind, amount: row.amount }))
    setLedgerRows(rows)
  }

  async function onReverse(ledgerId: string): Promise<void> {
    setStatus(loadingStatus)
    try {
      await adminReverseLedger(actorId, email, ledgerId)
      await loadLedger()
      setStatus(successStatus('Ters kayıt yazıldı.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="Yönetim">
      <p className="text-sm text-muted">
        Rol sunucuda (`user_roles`). MFA: N/A — yerel/demo (tasarımda zorunlu). Web push: N/A — uygulama içi yeterli.
      </p>
      <p className="text-sm text-muted">{NEGATIVE_BALANCE_RULE}</p>
      <FormNotice status={status} />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Rapor kuyruğu</h2>
        {!dash?.reports.length ? (
          <p className="text-sm text-muted">Bekleyen rapor yok.</p>
        ) : (
          dash.reports.map((row) => (
            <article key={row.spotId} className="rounded border border-muted/30 p-3 text-sm">
              <p>
                İlan {row.spotId.slice(0, 8)}… — {row.reportCount} rapor — {row.status}
              </p>
              <p className="text-muted">Sahip: {row.ownerId.slice(0, 8)}…</p>
              <button className={secondaryButtonClass} type="button" onClick={() => void onCloseSpot(row.spotId)}>
                İlanı kaldır
              </button>
            </article>
          ))
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Kötüye kullanım sinyalleri</h2>
        {!dash?.abuse.length ? (
          <p className="text-sm text-muted">Sinyal yok.</p>
        ) : (
          dash.abuse.map((row, index) => (
            <p key={`${row.signal}-${index}`} className="text-sm">
              {row.signal === 'repeat_pair'
                ? `Tekrarlayan çift: ${row.detailA?.slice(0, 8)}… / ${row.detailB?.slice(0, 8)}… (${row.metric})`
                : row.signal === 'new_accounts'
                  ? `Son 24 saatte çok yeni hesap: ${row.metric}`
                  : `${row.signal}: ${row.metric}`}
            </p>
          ))
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Kullanıcı askıya al</h2>
        <label className="flex flex-col gap-1 text-sm">
          Kullanıcı UUID
          <input className="min-h-11 rounded border px-3" value={suspendTarget} onChange={(e) => setSuspendTarget(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Gerekçe
          <input className="min-h-11 rounded border px-3" value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} />
        </label>
        <button className={buttonClass} type="button" onClick={() => void onSuspend()}>
          Askıya al
        </button>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Kupon stoğu</h2>
        <select className="min-h-11 rounded border px-3" value={restockReward} onChange={(e) => setRestockReward(e.target.value)}>
          {(dash?.rewards ?? []).map((row) => (
            <option key={row.id} value={row.id}>
              {row.title} (stok {row.stock})
            </option>
          ))}
        </select>
        <input
          className="min-h-11 rounded border px-3"
          inputMode="numeric"
          value={restockAmount}
          onChange={(e) => setRestockAmount(e.target.value)}
        />
        <button className={buttonClass} type="button" onClick={() => void onRestock()}>
          Stok ekle
        </button>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Haksız ödül — ters kayıt</h2>
        <div className="flex gap-2">
          <input
            className="min-h-11 flex-1 rounded border px-3"
            placeholder="Kullanıcı UUID"
            value={ledgerUser}
            onChange={(e) => setLedgerUser(e.target.value)}
          />
          <button className={secondaryButtonClass} type="button" onClick={() => void loadLedger()}>
            Hareketleri getir
          </button>
        </div>
        {ledgerRows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-2 text-sm">
            <span>
              {row.kind} {row.amount > 0 ? '+' : ''}
              {row.amount}
            </span>
            {row.kind !== 'reversal' ? (
              <button className={secondaryButtonClass} type="button" onClick={() => void onReverse(row.id)}>
                Ters kayıt
              </button>
            ) : null}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Son denetim kayıtları (demo)</h2>
        {!audit.length ? (
          <p className="text-sm text-muted">Kayıt yok.</p>
        ) : (
          audit.map((row) => (
            <p key={row.id} className="text-xs text-muted">
              {row.createdAt} — {row.action} / {row.entity}
            </p>
          ))
        )}
      </section>
    </Screen>
  )
}