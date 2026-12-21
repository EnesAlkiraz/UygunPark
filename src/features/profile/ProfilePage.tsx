import { useEffect, useState, type FormEvent } from 'react'
import { submitSupportRequest } from '@/features/admin/supportService'
import { fetchLedger } from '@/features/rewards/rewardService'
import { listOwnSpots, ownSpotStatusLabel, type OwnSpotListItem } from '@/features/spots/spotService'
import { VEHICLE_CLASS_LABELS } from '@/features/spots/constants'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { deleteAccountSchema } from '@/features/auth/schemas'
import { VEHICLE_LABELS } from '@/features/auth/constants'
import { ProfileForm } from '@/features/profile/ProfileForm'
import { isProfileComplete } from '@/features/profile/vehicle'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { badgeClass, dangerButtonClass, fieldClass, Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useAuth } from '@/hooks/useAuth'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { AYDINLATMA_METNI, KULLANIM_METNI, LEGAL, NAV, SUPPORT, formatTokenBalance } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

export function ProfilePage() {
  const { session, profile, saveProfile, signOut, requestAccountDeletion } = useAuth()
  const { balance } = useTokenBalance(session?.user.id)
  const [shareCount, setShareCount] = useState(0)
  const [arrivalCount, setArrivalCount] = useState(0)
  const { admin } = useIsAdmin()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState('')
  const [deleteStatus, setDeleteStatus] = useState<FormStatus>(idleStatus)
  const [deleteError, setDeleteError] = useState('')
  const [signOutStatus, setSignOutStatus] = useState<FormStatus>(idleStatus)
  const [supportSubject, setSupportSubject] = useState('')
  const [supportBody, setSupportBody] = useState('')
  const [supportStatus, setSupportStatus] = useState<FormStatus>(idleStatus)
  const [mySpots, setMySpots] = useState<OwnSpotListItem[]>([])
  const [spotsLoading, setSpotsLoading] = useState(true)
  const [spotsError, setSpotsError] = useState('')

  useEffect(() => {
    if (!session?.user.id) return
    const userId = session.user.id
    void fetchLedger(userId).then((rows) => {
      let shares = 0
      let arrivals = 0
      for (const row of rows) {
        if (row.kind === 'share_earn') shares += 1
        if (row.kind === 'park_earn') arrivals += 1
      }
      setShareCount(shares)
      setArrivalCount(arrivals)
    })
    void listOwnSpots(userId)
      .then((rows) => {
        setMySpots(rows)
        setSpotsError('')
      })
      .catch((error: unknown) => {
        setMySpots([])
        setSpotsError(toUserMessage(error))
      })
      .finally(() => {
        setSpotsLoading(false)
      })
  }, [session?.user.id])

  if (profile && !isProfileComplete(profile)) {
    return <Navigate to="/profil/olustur" replace />
  }

  async function onDelete(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = deleteAccountSchema.safeParse({ confirm })
    if (!parsed.success) {
      setDeleteError(parsed.error.issues[0]?.message ?? 'Onay gerekli.')
      setDeleteStatus(errorStatus('Formu kontrol et.'))
      return
    }
    setDeleteError('')
    setDeleteStatus(loadingStatus)
    try {
      await requestAccountDeletion()
      setDeleteStatus(successStatus('Hesap anonimleştirildi ve oturum kapatıldı.'))
      navigate('/', { replace: true })
    } catch (error) {
      setDeleteStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function onSignOut(): Promise<void> {
    setSignOutStatus(loadingStatus)
    try {
      await signOut()
      navigate('/', { replace: true })
    } catch (error) {
      setSignOutStatus(errorStatus(toUserMessage(error)))
    }
  }

  const displayName = profile?.displayName?.trim() || 'Üye'
  const vehicleLine = profile?.vehicleClass
    ? VEHICLE_LABELS[profile.vehicleClass]
    : 'Araç bilgisi eklenmedi'

  return (
    <Screen title={NAV.profil}>
      <section className={`${cardClass} flex flex-col gap-3 border-slate-100`}>
        <div className="flex items-start gap-3">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-cta text-lg font-bold text-white">
            {displayName.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <h2 className="text-xl font-bold text-ink">{displayName}</h2>
            <p className="text-xs text-muted">Üye · {session?.user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`${badgeClass} px-3 py-1`}>{shareCount} paylaşım</span>
          <span className={`${badgeClass} px-3 py-1`}>{arrivalCount} doğrulanmış varış</span>
          <span className="rounded-full bg-cta px-3 py-1 text-xs font-semibold text-white">
            {formatTokenBalance(balance)}
          </span>
        </div>
        <span className={`${badgeClass} w-fit border border-accent/30`}>✓ KVKK aydınlatma metni onaylı</span>
      </section>

      <article className={`${cardClass} border-slate-100`}>
        <h3 className="text-sm font-semibold text-ink">Aracım</h3>
        <p className="mt-1 text-sm text-muted">{vehicleLine}</p>
      </article>

      {admin ? (
        <Link className="min-h-11 text-sm font-medium text-accent-dark underline" to="/yonetim">
          Yönetim paneli
        </Link>
      ) : null}

      <details className={`${cardClass} border-slate-100`}>
        <summary className="cursor-pointer text-sm font-semibold text-ink">Hesap bilgilerini düzenle</summary>
        <div className="mt-3">
          <ProfileForm profile={profile} submitLabel="Değişiklikleri kaydet" onSave={saveProfile} />
        </div>
      </details>

      <nav className={`${cardClass} flex flex-col divide-y divide-slate-100 border-slate-100 p-0`} aria-label="Profil menüsü">
        <details className="px-4 py-3">
          <summary className="min-h-11 cursor-pointer font-medium text-ink">{LEGAL.aydinlatma}</summary>
          <p className="mt-2 pb-2 text-sm text-muted">{AYDINLATMA_METNI}</p>
        </details>
        <details className="px-4 py-3">
          <summary className="min-h-11 cursor-pointer font-medium text-ink">{LEGAL.kosullar}</summary>
          <p className="mt-2 pb-2 text-sm text-muted">{KULLANIM_METNI}</p>
        </details>
        <details className="px-4 py-3">
          <summary className="min-h-11 cursor-pointer font-medium text-ink">İlanlarım ve geçmiş</summary>
          {spotsLoading ? (
            <p className="mt-2 pb-2 text-sm text-muted" role="status">
              İlanların yükleniyor…
            </p>
          ) : spotsError ? (
            <p className="mt-2 pb-2 text-sm text-danger" role="alert">
              {spotsError}
            </p>
          ) : mySpots.length === 0 ? (
            <p className="mt-2 pb-2 text-sm text-muted">Henüz ilanın yok. Paylaş sekmesinden yer açabilirsin.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-2 pb-2">
              {mySpots.map((spot) => (
                <li key={spot.id}>
                  <Link className="inline-flex min-h-11 items-center text-sm font-medium text-accent-dark underline" to={`/ilan/${spot.id}`}>
                    {VEHICLE_CLASS_LABELS[spot.vehicleClass]} · {ownSpotStatusLabel(spot.status)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="mb-2 inline-flex min-h-11 items-center text-sm font-medium text-accent-dark underline" to="/paylas">
            Yeni paylaşım
          </Link>
        </details>
        {SUPPORT.email ? (
          <a className="min-h-11 px-4 py-3 font-medium text-ink active:bg-mint/50" href={`mailto:${SUPPORT.email}`}>
            Yardım ve destek
          </a>
        ) : null}
      </nav>

      <div className="h-px bg-slate-200" />
      <button className={secondaryButtonClass} type="button" onClick={() => void onSignOut()}>
        Oturumu kapat
      </button>
      <FormNotice status={signOutStatus} />
      <section className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold text-ink">{SUPPORT.title}</h2>
        <p className="text-sm text-muted">{SUPPORT.hint}</p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (!session?.user.id) return
            setSupportStatus(loadingStatus)
            void submitSupportRequest(session.user.id, supportSubject.trim(), supportBody.trim())
              .then(() => {
                setSupportSubject('')
                setSupportBody('')
                setSupportStatus(successStatus('Talebin kaydedildi.'))
              })
              .catch((error) => setSupportStatus(errorStatus(toUserMessage(error))))
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Konu
            <input className={fieldClass} value={supportSubject} onChange={(event) => setSupportSubject(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Açıklama
            <textarea className={`${fieldClass} min-h-24`} value={supportBody} onChange={(event) => setSupportBody(event.target.value)} />
          </label>
          <FormNotice status={supportStatus} />
          <button className={secondaryButtonClass} type="submit" disabled={supportStatus.kind === 'loading'}>
            Gönder
          </button>
        </form>
      </section>
      <section className={`${cardClass} flex flex-col gap-3 border-danger/30`}>
        <h2 className="text-lg font-medium text-danger">Hesabı sil</h2>
        <p className="text-sm text-muted">
          Profil ve araç bilgisi anonimleşir; paylaşılan fotoğraflar silinmeye çalışılır. Jeton geçmişi yasal saklama
          sürelerine tabidir.
        </p>
        <form className="flex flex-col gap-3" onSubmit={(event) => void onDelete(event)}>
          <label className="flex flex-col gap-1 text-sm">
            Onay için SIL yaz
            <input
              className={fieldClass}
              type="text"
              autoComplete="off"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
            <FieldError message={deleteError} />
          </label>
          <FormNotice status={deleteStatus} />
          <button className={dangerButtonClass} type="submit" disabled={deleteStatus.kind === 'loading'}>
            Silme talebini gönder
          </button>
        </form>
      </section>
    </Screen>
  )
}
