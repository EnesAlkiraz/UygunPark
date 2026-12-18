import { useRef } from 'react'
import { clampLat, clampLng, tileImageUrl } from '@/features/spots/location'

type PinMapProps = {
  lat: number
  lng: number
  onMove: (lat: number, lng: number) => void
}

export function PinMap({ lat, lng, onMove }: PinMapProps) {
  const drag = useRef<{ x: number; y: number; lat: number; lng: number } | null>(null)
  const template = import.meta.env.VITE_TILE_URL ?? ''
  const tile = tileImageUrl(template, lat, lng)

  function nudge(dLat: number, dLng: number): void {
    onMove(clampLat(lat + dLat), clampLng(lng + dLng))
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className="relative h-48 w-full overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-inner"
        role="application"
        tabIndex={0}
        aria-label="Park pini. Sürükleyin veya ok tuşlarıyla kaydırın."
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp') nudge(0.0002, 0)
          if (event.key === 'ArrowDown') nudge(-0.0002, 0)
          if (event.key === 'ArrowLeft') nudge(0, -0.0002)
          if (event.key === 'ArrowRight') nudge(0, 0.0002)
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { x: event.clientX, y: event.clientY, lat, lng }
        }}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          onMove(clampLat(start.lat - dy * 0.00008), clampLng(start.lng + dx * 0.00008))
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      >
        {tile ? (
          <img className="h-full w-full object-cover" src={tile} alt="" loading="lazy" decoding="async" />
        ) : null}
        <span className="absolute top-1/2 left-1/2 flex size-8 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full border-2 border-surface bg-gradient-to-br from-accent to-accent-dark text-xs font-bold text-white shadow-lg">
          P
        </span>
      </div>
      <p className="text-xs text-muted">
        {tile ? '© OpenStreetMap katkıda bulunanlar' : 'Önizleme haritası. Pini sürükleyin veya koordinat girin.'}
      </p>
    </div>
  )
}
