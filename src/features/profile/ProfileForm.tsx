import { useState, type FormEvent } from 'react'
import { VEHICLE_CLASS_LABELS, VEHICLE_CLASSES } from '@/constants/vehicleTypes'
import { DOOR_CLEARANCE_LABELS, VERI_KULLANIM_NOTU } from '@/features/auth/constants'
import { profileSchema } from '@/features/auth/schemas'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, fieldClass } from '@/components/Screen'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'
import { DEFAULT_DOOR_CLEARANCE, DOOR_CLEARANCES, type Profile, type ProfileDraft } from '@/types'

type ProfileFormProps = {
  profile: Profile | null
  submitLabel: string
  onSave: (draft: ProfileDraft) => Promise<void>
}

export function ProfileForm({ profile, submitLabel, onSave }: ProfileFormProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '')
  const [vehicleClass, setVehicleClass] = useState(profile?.vehicleClass ?? '')
  const [doorClearance, setDoorClearance] = useState(profile?.doorClearance ?? DEFAULT_DOOR_CLEARANCE)
  const [declaredAdult, setDeclaredAdult] = useState(profile?.declaredAdult ?? false)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const parsed = profileSchema.safeParse({
      displayName,
      vehicleClass,
      doorClearance,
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
      await onSave(parsed.data)
      setStatus(successStatus('Profil kaydedildi.'))
    } catch (error) {
      setStatus(errorStatus(toUserMessage(error)))
    }
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={(event) => void onSubmit(event)} noValidate>
      <label className="flex flex-col gap-1 text-sm">
        Görünen ad
        <input
          className={fieldClass}
          type="text"
          autoComplete="nickname"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <FieldError message={fieldErrors.displayName} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Araç sınıfı</legend>
        {VEHICLE_CLASSES.map((value) => (
          <label
            key={value}
            className={`flex min-h-11 w-full cursor-pointer items-center rounded-2xl border px-3 text-sm ${
              vehicleClass === value
                ? 'border-accent-dark bg-mint font-medium text-ink'
                : 'border-slate-200 bg-surface text-ink'
            }`}
          >
            <input
              className="sr-only"
              type="radio"
              name="vehicleClass"
              value={value}
              checked={vehicleClass === value}
              onChange={() => setVehicleClass(value)}
            />
            {VEHICLE_CLASS_LABELS[value]}
          </label>
        ))}
        <FieldError message={fieldErrors.vehicleClass} />
      </fieldset>
      <label className="flex flex-col gap-1 text-sm">
        Kapı açma payı
        <select
          className={fieldClass}
          value={doorClearance}
          onChange={(event) => {
            const next = DOOR_CLEARANCES.find((item) => item === event.target.value)
            if (next) setDoorClearance(next)
          }}
        >
          {DOOR_CLEARANCES.map((value) => (
            <option key={value} value={value}>
              {DOOR_CLEARANCE_LABELS[value]}
            </option>
          ))}
        </select>
        <FieldError message={fieldErrors.doorClearance} />
      </label>
      <p className="text-sm text-muted">{VERI_KULLANIM_NOTU}</p>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input
          className="mt-1 size-5"
          type="checkbox"
          checked={declaredAdult}
          onChange={(event) => setDeclaredAdult(event.target.checked)}
        />
        18 yaşından büyüğüm.
      </label>
      <FieldError message={fieldErrors.declaredAdult} />
      <FormNotice status={status} />
      <button className={buttonClass} type="submit" disabled={status.kind === 'loading'}>
        {submitLabel}
      </button>
    </form>
  )
}
