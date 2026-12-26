import { useId, useState, type FormEvent } from 'react'
import { OverlayPortal } from '@/components/OverlayPortal'
import {
  buttonClass,
  fieldClass,
  overlayClass,
  secondaryButtonClass,
} from '@/components/Screen'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'

const REPORT_REASONS = [
  { id: 'gone', label: 'Yer boş değil / dolmuş' },
  { id: 'wrong_place', label: 'Konum yanlış' },
  { id: 'privacy', label: 'Fotoğrafta kişi veya plaka var' },
  { id: 'other', label: 'Diğer' },
] as const

type ReportReasonId = (typeof REPORT_REASONS)[number]['id']

type ReportDialogProps = {
  title?: string
  busy?: boolean
  onClose: () => void
  onSubmit: (input: {
    reason: ReportReasonId
    note: string
  }) => Promise<void> | void
}

export function ReportDialog({
  title = 'İlanı bildir',
  busy = false,
  onClose,
  onSubmit,
}: ReportDialogProps) {
  const titleId = useId()
  const [reason, setReason] = useState<ReportReasonId>('gone')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  useBodyScrollLock()

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault()
    if (busy) return
    setError('')
    try {
      await onSubmit({ reason, note: note.trim() })
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Bildirim gönderilemedi.',
      )
    }
  }

  return (
    <OverlayPortal>
      <div
        className={`${overlayClass} p-4 sm:items-center`}
        role="presentation"
      >
        <button
          className="absolute inset-0 cursor-default"
          type="button"
          aria-label="Bildirimi kapat"
          onClick={onClose}
        />
        <form
          className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-2xl bg-surface p-4 shadow-xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onSubmit={(event) => void handleSubmit(event)}
        >
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          <p className="text-sm text-muted">
            Bildirimin incelenir. Neden ve not kayda geçer.
          </p>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-ink">Neden</legend>
            {REPORT_REASONS.map((item) => (
              <label
                key={item.id}
                className="flex min-h-11 items-center gap-3 text-sm"
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={item.id}
                  checked={reason === item.id}
                  onChange={() => setReason(item.id)}
                />
                {item.label}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            Açıklama (isteğe bağlı)
            <textarea
              className={`${fieldClass} min-h-20`}
              maxLength={280}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className={buttonClass} type="submit" disabled={busy}>
              {busy ? 'Gönderiliyor…' : 'Gönder'}
            </button>
            <button
              className={secondaryButtonClass}
              type="button"
              disabled={busy}
              onClick={onClose}
            >
              Vazgeç
            </button>
          </div>
        </form>
      </div>
    </OverlayPortal>
  )
}
