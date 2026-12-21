import { DURATION, formatInteger } from '@/lib/i18n/tr'

type DurationLabelProps = {
  remainingMinutes: number
  fillEtaMinutes: number
  fillEtaLabel: string
  distanceLabel?: string
}

function remainingTone(minutes: number): { badge: string; dot: string } {
  if (minutes > 10) {
    return { badge: 'bg-mint text-cta', dot: 'bg-accent' }
  }
  if (minutes >= 5) {
    return { badge: 'bg-amber-100 text-amber-950', dot: 'bg-amber-500' }
  }
  return { badge: 'bg-orange-100 text-orange-950', dot: 'bg-orange-500' }
}

export function DurationLabel({
  remainingMinutes,
  fillEtaMinutes,
  fillEtaLabel,
  distanceLabel,
}: DurationLabelProps) {
  const remaining = Math.ceil(remainingMinutes)
  const tone = remainingTone(remainingMinutes)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${tone.badge}`}
        >
          <span className={`size-2 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
          <span className="sr-only">Süre bilgisi: </span>
          Kalan {formatInteger(remaining)} dk
        </span>
        {distanceLabel ? (
          <span className="text-sm font-semibold text-ink">{distanceLabel}</span>
        ) : null}
      </div>
      <p className="text-sm text-muted">{DURATION.fillEta(fillEtaMinutes, fillEtaLabel)}</p>
      <span className="sr-only">{DURATION.remaining(remainingMinutes)}</span>
    </div>
  )
}
