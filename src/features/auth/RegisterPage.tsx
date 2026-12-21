import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AYDINLATMA_METNI, KULLANIM_METNI } from '@/features/auth/constants'
import { setPendingEmail } from '@/features/auth/pendingEmail'
import { PASSWORD_MIN_LENGTH, registerSchema } from '@/features/auth/schemas'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass, Screen } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'

export function RegisterPage() {
  const { session, signUp } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [consentAydinlatma, setConsentAydinlatma] = useState(false)
  const [consentKullanim, setConsentKullanim] = useState(false)
  const [declaredAdult, setDeclaredAdult] = useState(false)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  if (session) {
    return <Navigate to="/profil/olustur" replace />
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = registerSchema.safeParse({
      email,
      password,
      passwordConfirm,
      consentAydinlatma,
      consentKullanim,
      declaredAdult,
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
      const result = await signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        declaredAdult: parsed.data.declaredAdult,
      })
      setPendingEmail(parsed.data.email)
      if (result.needsEmailVerification && !result.hasSession) {
        navigate(`/eposta-dogrula?email=${encodeURIComponent(parsed.data.email)}`)
        return
      }
      navigate('/profil/olustur', { replace: true })
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <Screen title="Kayıt">
      <p className="text-sm text-muted">Kayıt sonrası e-postanı doğrulayıp profilini tamamlayarak paylaşıma başlayabilirsin.</p>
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
          <span className="relative">
            <input
              className={`${fieldClass} pr-28`}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby="password-hint"
            />
            <button
              className="absolute inset-y-0 right-1 my-auto min-h-11 rounded-xl px-3 text-sm font-medium text-accent-dark"
              type="button"
              onClick={() => setShowPassword((current) => !current)}
            >
              {showPassword ? 'Gizle' : 'Parolayı göster'}
            </button>
          </span>
          <span id="password-hint" className="text-xs text-muted">
            En az {PASSWORD_MIN_LENGTH} karakter.
          </span>
          <FieldError message={fieldErrors.password} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Parola tekrar
          <input
            className={fieldClass}
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={passwordConfirm}
            onChange={(event) => setPasswordConfirm(event.target.value)}
          />
          <FieldError message={fieldErrors.passwordConfirm} />
        </label>
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            className="mt-1 size-5"
            type="checkbox"
            checked={consentAydinlatma}
            onChange={(event) => setConsentAydinlatma(event.target.checked)}
          />
          <span>
            <span className="font-medium">Aydınlatma metnini okudum.</span>
            <span className="mt-1 block text-muted">{AYDINLATMA_METNI}</span>
          </span>
        </label>
        <FieldError message={fieldErrors.consentAydinlatma} />
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            className="mt-1 size-5"
            type="checkbox"
            checked={consentKullanim}
            onChange={(event) => setConsentKullanim(event.target.checked)}
          />
          <span>
            <span className="font-medium">Kullanım koşullarını kabul ediyorum.</span>
            <span className="mt-1 block text-muted">{KULLANIM_METNI}</span>
          </span>
        </label>
        <FieldError message={fieldErrors.consentKullanim} />
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            className="mt-1 size-5"
            type="checkbox"
            checked={declaredAdult}
            onChange={(event) => setDeclaredAdult(event.target.checked)}
          />
          <span>18 yaşından büyüğüm.</span>
        </label>
        <FieldError message={fieldErrors.declaredAdult} />
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
          Kayıt ol
        </button>
      </form>
      <p className="text-sm text-muted">
        Hesabın var mı? <Link className="font-medium text-accent-dark underline" to="/giris">Giriş yap</Link>
      </p>
    </Screen>
  )
}
