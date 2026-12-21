import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { resetPasswordSchema } from '@/features/auth/schemas'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass, Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function ResetPasswordPage() {
  const { demo, session, updatePassword } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = resetPasswordSchema.safeParse({
      email: demo ? email : undefined,
      password,
      passwordConfirm,
    })
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        next[key] = issue.message
      }
      setFieldErrors(next)
      setStatus(errorStatus('Formu kontrol et.'))
      return
    }
    setFieldErrors({})
    setStatus(loadingStatus)
    try {
      await updatePassword(parsed.data.password, parsed.data.email)
      setStatus(successStatus('Parola güncellendi.'))
      window.setTimeout(() => navigate(session ? '/profil' : '/giris', { replace: true }), 600)
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="Yeni parola">
      {demo ? (
        <p className="text-sm text-muted">E-posta bağlantısı gelmediyse kayıtlı adresinle buradan yeni parola belirleyebilirsin.</p>
      ) : null}
      <form className="flex flex-col gap-3" onSubmit={(event) => void onSubmit(event)} noValidate>
        {demo && !session ? (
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
        ) : null}
        <label className="flex flex-col gap-1 text-sm">
          Yeni parola
          <input
            className={fieldClass}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <FieldError message={fieldErrors.password} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Parola tekrar
          <input
            className={fieldClass}
            type="password"
            autoComplete="new-password"
            value={passwordConfirm}
            onChange={(event) => setPasswordConfirm(event.target.value)}
          />
          <FieldError message={fieldErrors.passwordConfirm} />
        </label>
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
          Parolayı kaydet
        </button>
      </form>
      <Link className="text-sm font-medium text-accent-dark underline" to="/giris">
        Girişe dön
      </Link>
    </Screen>
  )
}
