import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getSession } from '@/features/auth/authService'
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
      setStatus(errorStatus('Formu kontrol et.'))
      return
    }
    setFieldError('')
    setStatus(loadingStatus)
    try {
      await resendVerification(email.trim().toLowerCase())
      setStatus(successStatus(demo ? 'Doğrulama yeniden hazır.' : 'Doğrulama e-postası yeniden gönderildi.'))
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

  async function onConfirmed(): Promise<void> {
    setStatus(loadingStatus)
    try {
      const next = await getSession()
      if (next?.user.emailVerified) {
        navigate('/profil/olustur', { replace: true })
        return
      }
      setStatus(
        errorStatus(
          demo
            ? 'Doğrulama henüz tamamlanmadı. Demo’da «E-postayı şimdi doğrula»yı kullan.'
            : 'Doğrulama henüz görünmüyor. Bağlantıyı bu telefonda açıp tekrar dene.',
        ),
      )
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="E-posta doğrulama">
      <p className="text-sm text-muted">Kayıttan sonra gelen bağlantı ile hesabını doğrula; ardından profilini tamamla.</p>
      <p className="text-sm text-muted">
        Gelen kutunu ve spam klasörünü kontrol et. Bağlantıyı aynı telefonda aç; doğruladıktan sonra «Doğruladım, devam
        et»e bas.
      </p>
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
        <button
          className={secondaryButtonClass}
          type="button"
          disabled={status.kind === 'loading'}
          onClick={() => void onConfirmed()}
        >
          Doğruladım, devam et
        </button>
        {demo ? (
          <button
            className={secondaryButtonClass}
            type="button"
            disabled={status.kind === 'loading'}
            onClick={() => void onDemoVerify()}
          >
            E-postayı şimdi doğrula
          </button>
        ) : null}
      </form>
      <Link className="text-sm font-medium text-accent-dark underline" to="/giris">
        Girişe dön
      </Link>
    </Screen>
  )
}
