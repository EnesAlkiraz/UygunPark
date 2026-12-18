import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { deleteAccountSchema } from '@/features/auth/schemas'
import { ProfileForm } from '@/features/profile/ProfileForm'
import { isProfileComplete } from '@/features/profile/vehicle'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { dangerButtonClass, fieldClass, Screen, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function ProfilePage() {
  const { demo, session, profile, saveProfile, signOut, requestAccountDeletion } = useAuth()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState('')
  const [deleteStatus, setDeleteStatus] = useState<FormStatus>(idleStatus)
  const [deleteError, setDeleteError] = useState('')
  const [signOutStatus, setSignOutStatus] = useState<FormStatus>(idleStatus)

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
    <Screen title="Profil">
      <p className="text-sm text-muted">{session?.user.email}</p>
      {demo ? <p className="text-sm text-muted">Demo oturum: veri bu tarayıcıda.</p> : null}
      <ProfileForm profile={profile} submitLabel="Değişiklikleri kaydet" onSave={saveProfile} />
      <div className="h-px bg-muted/20" />
      <button className={secondaryButtonClass} type="button" onClick={() => void onSignOut()}>
        Oturumu kapat
      </button>
      <FormNotice status={signOutStatus} />
      <section className="flex flex-col gap-3 rounded-md border border-danger/30 bg-surface p-4">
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
