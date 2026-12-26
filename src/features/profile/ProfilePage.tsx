import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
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
import {
  CarIcon,
  ChevronRightIcon,
  FileTextIcon,
  LifeBuoyIcon,
  ListIcon,
  ScrollTextIcon,
  ShieldIcon,
  UserRoundIcon,
} from '@/components/UiIcons'
import { badgeClass, dangerButtonClass, fieldClass, Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useAuth } from '@/hooks/useAuth'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { AYDINLATMA_METNI, KULLANIM_METNI, LEGAL, NAV, SUPPORT } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

function ProfileDisclosure({
  icon,
  title,
  children,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
}) {
  return (
    <details className="profile-disclosure px-4 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint text-accent-dark">
          {icon}
        </span>
        <span className="min-w-0 flex-1 text-sm font-medium text-ink">{title}</span>
        <ChevronRightIcon className="profile-chevron size-4 shrink-0 text-muted transition-transform" />
      </summary>
      <div className="pb-3 pl-12">{children}</div>
    </details>
  )
}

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
      <section className={`${cardClass} flex flex-col gap-4`}>
        <div className="flex items-start gap-3">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-cta text-lg font-bold text-white">
            {displayName.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-ink">{displayName}</h2>
            <p className="truncate text-xs text-muted">Üye · {session?.user.email}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-canvas px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums text-ink">{shareCount}</p>
            <p className="text-[11px] leading-tight text-muted">paylaşım</p>
          </div>
          <div className="rounded-xl bg-canvas px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums text-ink">{arrivalCount}</p>
            <p className="text-[11px] leading-tight text-muted">doğrulanmış varış</p>
          </div>
          <div className="rounded-xl bg-mint px-2 py-2.5 text-center">
            <p className="text-lg font-semibold tabular-nums text-accent-dark">{balance ?? 0}</p>
            <p className="text-[11px] leading-tight text-accent-dark">jeton</p>
          </div>
        </div>
        <span className={`${badgeClass} w-fit border border-accent/30`}>✓ KVKK aydınlatma metni onaylı</span>
      </section>

      <article className={`${cardClass} flex items-center gap-3`}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate">
          <CarIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">Aracım</h3>
          <p className="truncate text-sm text-muted">{vehicleLine}</p>
        </div>
      </article>

      <nav className={`${cardClass} flex flex-col divide-y divide-slate-100 p-0`} aria-label="Profil menüsü">
        {admin ? (
          <Link className="flex min-h-11 items-center gap-3 px-4 py-2 active:bg-canvas" to="/yonetim">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint text-accent-dark">
              <ShieldIcon className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-ink">Yönetim paneli</span>
            <ChevronRightIcon className="size-4 shrink-0 text-muted" />
          </Link>
        ) : null}
        <ProfileDisclosure icon={<UserRoundIcon className="size-5" />} title="Hesap bilgilerini düzenle">
          <ProfileForm profile={profile} submitLabel="Değişiklikleri kaydet" onSave={saveProfile} />
        </ProfileDisclosure>
        <ProfileDisclosure icon={<FileTextIcon className="size-5" />} title={LEGAL.aydinlatma}>
          <p className="text-sm leading-relaxed text-muted">{AYDINLATMA_METNI}</p>
        </ProfileDisclosure>
        <ProfileDisclosure icon={<ScrollTextIcon className="size-5" />} title={LEGAL.kosullar}>
          <p className="text-sm leading-relaxed text-muted">{KULLANIM_METNI}</p>
        </ProfileDisclosure>
        <ProfileDisclosure icon={<ListIcon className="size-5" />} title="İlanlarım ve geçmiş">
          {spotsLoading ? (
            <p className="text-sm text-muted" role="status">
              İlanların yükleniyor…
            </p>
          ) : spotsError ? (
            <p className="text-sm text-danger" role="alert">
              {spotsError}
            </p>
          ) : mySpots.length === 0 ? (
            <p className="text-sm text-muted">Henüz ilanın yok. Paylaş sekmesinden yer açabilirsin.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {mySpots.map((spot) => (
                <li key={spot.id}>
                  <Link className="inline-flex min-h-11 items-center text-sm font-medium text-accent-dark underline" to={`/ilan/${spot.id}`}>
                    {VEHICLE_CLASS_LABELS[spot.vehicleClass]} · {ownSpotStatusLabel(spot.status)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-accent-dark underline" to="/paylas">
            Yeni paylaşım
          </Link>
        </ProfileDisclosure>
        {SUPPORT.email ? (
          <a className="flex min-h-11 items-center gap-3 px-4 py-2 active:bg-canvas" href={`mailto:${SUPPORT.email}`}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate">
              <LifeBuoyIcon className="size-5" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-ink">Yardım ve destek</span>
            <ChevronRightIcon className="size-4 shrink-0 text-muted" />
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
