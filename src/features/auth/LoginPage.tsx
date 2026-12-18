import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { loginSchema } from '@/features/auth/schemas'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass, Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, type FormStatus } from '@/lib/formStatus'
import { safeRedirectPath } from '@/lib/redirect'
import { toUserMessage } from '@/lib/userMessage'
import { isProfileComplete } from '@/features/profile/vehicle'

export function LoginPage() {
  const { demo, session, profile, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  if (session) {
    const next = isProfileComplete(profile ?? { displayName: null, vehicleClass: null, declaredAdult: false })
      ? safeRedirectPath(location.state && typeof location.state === 'object' && 'from' in location.state ? location.state.from : undefined)
      : '/profil/olustur'
    return <Navigate to={next} replace />
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        next[key] = issue.message
      }
      setFieldErrors(next)
      setStatus(errorStatus('Formu kontrol edin.'))
      return
    }
    setFieldErrors({})
    setStatus(loadingStatus)
    try {
      await signIn(parsed.data.email, parsed.data.password)
      navigate(safeRedirectPath(location.state && typeof location.state === 'object' && 'from' in location.state ? location.state.from : undefined), {
        replace: true,
      })
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="Giriş">
      {demo ? (
        <p className="text-sm text-muted">
          Supabase yok; hesaplar bu tarayıcıda tutulur. Demo yönetici: admin@uygunpark.demo / 12345678
        </p>
      ) : null}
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
        <label className="flex flex-col gap-1 text-sm">
          Parola
          <input
            className={fieldClass}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <FieldError message={fieldErrors.password} />
        </label>
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
          Giriş yap
        </button>
      </form>
      <p className="text-sm text-muted">
        Hesabın yok mu? <Link className="text-accent underline" to="/kayit">Kayıt ol</Link>
      </p>
      <p className="text-sm text-muted">
        <Link className="text-accent underline" to="/parola-unuttum">
          Parolamı unuttum
        </Link>
      </p>
    </Screen>
  )
}
