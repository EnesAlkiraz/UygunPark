import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { forgotPasswordSchema } from '@/features/auth/schemas'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass, Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function ForgotPasswordPage() {
  const { demo, requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = forgotPasswordSchema.safeParse({ email })
    if (!parsed.success) {
      setFieldErrors({ email: parsed.error.issues[0]?.message ?? 'E-posta gerekli.' })
      setStatus(errorStatus('Formu kontrol et.'))
      return
    }
    setFieldErrors({})
    setStatus(loadingStatus)
    try {
      await requestPasswordReset(parsed.data.email)
      setStatus(
        successStatus(
          demo
            ? 'Sıfırlama hazır. Yeni parolanı belirlemek için sonraki ekrana geç.'
            : 'Varsa bu adrese sıfırlama bağlantısı gönderilir.',
        ),
      )
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="Parola sıfırla">
      <form className="flex flex-col gap-3" onSubmit={(event) => void onSubmit(event)} noValidate>
        <label className="flex flex-col gap-1 text-sm">
          E-posta
          <input
            className={fieldClass}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <FieldError message={fieldErrors.email} />
        </label>
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
          Bağlantı gönder
        </button>
      </form>
      {demo ? (
        <p className="text-sm text-muted">
          <Link className="font-medium text-accent-dark underline" to={`/parola-yenile?email=${encodeURIComponent(email)}`}>
            Yeni parola belirle
          </Link>
        </p>
      ) : null}
      <Link className="text-sm font-medium text-accent-dark underline" to="/giris">
        Girişe dön
      </Link>
    </Screen>
  )
}
