import { useState, type FormEvent } from 'react'
import { submitSupportRequest } from '@/features/admin/supportService'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { deleteAccountSchema } from '@/features/auth/schemas'
import { ProfileForm } from '@/features/profile/ProfileForm'
import { isProfileComplete } from '@/features/profile/vehicle'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { dangerButtonClass, fieldClass, Screen, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useIsAdmin } from '@/hooks/useIsAdmin'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { AYDINLATMA_METNI, KULLANIM_METNI, LEGAL, NAV, SUPPORT } from '@/lib/i18n/tr'
import { toUserMessage } from '@/lib/userMessage'

export function ProfilePage() {
  const { demo, session, profile, saveProfile, signOut, requestAccountDeletion } = useAuth()
  const { admin } = useIsAdmin()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState('')
  const [deleteStatus, setDeleteStatus] = useState<FormStatus>(idleStatus)
  const [deleteError, setDeleteError] = useState('')
  const [signOutStatus, setSignOutStatus] = useState<FormStatus>(idleStatus)
  const [supportSubject, setSupportSubject] = useState('')
  const [supportBody, setSupportBody] = useState('')
  const [supportStatus, setSupportStatus] = useState<FormStatus>(idleStatus)

  if (profile && !isProfileComplete(profile)) {
    return <Navigate to="/profil/olustur" replace />
  }

  async function onDelete(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = deleteAccountSchema.safeParse({ confirm })
    if (!parsed.success) {
      setDeleteError(parsed.error.issues[0]?.message ?? 'Onay gerekli.')
      setDeleteStatus(errorStatus('Formu kontrol edin.'))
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

  return (
    <Screen title={NAV.profil}>
      <p className="text-sm text-muted">{session?.user.email}</p>
      {demo ? <p className="text-sm text-muted">Demo oturum: veri bu tarayıcıda.</p> : null}
      {admin ? (
        <Link className="min-h-11 text-sm text-accent-dark underline" to="/yonetim">
          Yönetim paneli
        </Link>
      ) : null}
      <ProfileForm profile={profile} submitLabel="Değişiklikleri kaydet" onSave={saveProfile} />
      <section className={`${cardClass} flex flex-col gap-3 text-sm`}>
        <h2 className="text-lg font-medium">Yasal ve destek</h2>
        <details>
          <summary className="min-h-11 cursor-pointer font-medium">{LEGAL.aydinlatma}</summary>
          <p className="mt-2 text-muted">{AYDINLATMA_METNI}</p>
        </details>
        <details>
          <summary className="min-h-11 cursor-pointer font-medium">{LEGAL.kosullar}</summary>
          <p className="mt-2 text-muted">{KULLANIM_METNI}</p>
        </details>
        <p className="text-muted">{SUPPORT.hint}</p>
        <a className="min-h-11 text-accent-dark underline" href={`mailto:${SUPPORT.email}`}>
          {SUPPORT.email}
        </a>
      </section>
      <div className="h-px bg-muted/20" />
      <button className={secondaryButtonClass} type="button" onClick={() => void onSignOut()}>
        Oturumu kapat
      </button>
      <FormNotice status={signOutStatus} />
      <section className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="text-lg font-medium">{SUPPORT.title}</h2>
        <p className="text-sm text-muted">Kayıt uygulama içinde tutulur; yanıt e-posta ile değil destek kanalından.</p>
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
                setSupportStatus(successStatus('Talebiniz kaydedildi.'))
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
          Profil ve araç bilgisi anonimleşir, fotoğraflar silinmeye çalışılır. Jeton defteri yerel demoda
          silinemez.
        </p>
        <form className="flex flex-col gap-3" onSubmit={(event) => void onDelete(event)}>
          <label className="flex flex-col gap-1 text-sm">
            Onay için SIL yazın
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
