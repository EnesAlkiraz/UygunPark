import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getPendingEmail } from '@/features/auth/pendingEmail'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass, Screen, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function VerifyEmailPage() {
  const { demo, resendVerification, verifyEmailDemo } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState(params.get('email') ?? getPendingEmail())
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldError, setFieldError] = useState('')

  async function onResend(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!email.trim()) {
      setFieldError('E-posta gerekli.')
      setStatus(errorStatus('Formu kontrol edin.'))
      return
    }
    setFieldError('')
    setStatus(loadingStatus)
    try {
      await resendVerification(email.trim().toLowerCase())
      setStatus(successStatus(demo ? 'Demo: doğrulama yeniden hazır.' : 'Doğrulama e-postası yeniden gönderildi.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  async function onDemoVerify(): Promise<void> {
    if (!email.trim()) {
      setFieldError('E-posta gerekli.')
      return
    }
    setStatus(loadingStatus)
    try {
      await verifyEmailDemo(email.trim().toLowerCase())
      navigate('/profil/olustur', { replace: true })
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="E-posta doğrulama">
      <p className="text-sm text-muted">Kayıttan sonra gelen bağlantı ile hesabını doğrula. PWA dönüş testi: N/A - yerel/demo.</p>
      <form className="flex flex-col gap-3" onSubmit={(event) => void onResend(event)}>
        <label className="flex flex-col gap-1 text-sm">
          E-posta
          <input
            className={fieldClass}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FieldError message={fieldError} />
        </label>
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
          Doğrulama e-postasını yeniden gönder
        </button>
        {demo ? (
          <button
            className={secondaryButtonClass}
            type="button"
            disabled={status.kind === 'loading'}
            onClick={() => void onDemoVerify()}
          >
            Demo: e-postayı doğrula
          </button>
        ) : null}
      </form>
      <Link className="text-sm text-accent underline" to="/giris">
        Girişe dön
      </Link>
    </Screen>
  )
}
