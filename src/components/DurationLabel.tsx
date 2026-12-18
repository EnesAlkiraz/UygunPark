import { DURATION } from '@/lib/i18n/tr'

type DurationLabelProps = {
  remainingMinutes: number
  fillEtaMinutes: number
  fillEtaLabel: string
}

export function DurationLabel({ remainingMinutes, fillEtaMinutes, fillEtaLabel }: DurationLabelProps) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p>
        <span className="sr-only">Süre bilgisi: </span>
        {DURATION.remaining(remainingMinutes)}
      </p>
      <p className="text-muted">{DURATION.fillEta(fillEtaMinutes, fillEtaLabel)}</p>
    </div>
  )
}