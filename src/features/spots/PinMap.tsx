import { useEffect, useRef } from 'react'
import type { Map as LeafletMap, Marker } from 'leaflet'
import { readTileUrlTemplate } from '@/features/spots/mapConfig'
import { dragPinDivIcon } from '@/features/spots/mapPinIcon'
import { clampLat, clampLng } from '@/features/spots/location'

type PinMapProps = {
  lat: number
  lng: number
  onMove: (lat: number, lng: number) => void
  recenterKey?: number
  onLocate?: () => void | Promise<void>
  locating?: boolean
}

export function PinMap({
  lat,
  lng,
  onMove,
  recenterKey = 0,
  onLocate,
  locating = false,
}: PinMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const onMoveRef = useRef(onMove)
  const posRef = useRef({ lat, lng })

  useEffect(() => {
    onMoveRef.current = onMove
  }, [onMove])

  useEffect(() => {
    posRef.current = { lat, lng }
  }, [lat, lng])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const leaflet = await import('leaflet')
        await import('leaflet/dist/leaflet.css')
        if (cancelled || !hostRef.current || mapRef.current) return

        const start = posRef.current
        const map = leaflet.map(hostRef.current, {
          center: [start.lat, start.lng],
          zoom: 16,
          zoomControl: true,
        })
        leaflet
          .tileLayer(readTileUrlTemplate(), {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
          })
          .addTo(map)

        const marker = leaflet
          .marker([start.lat, start.lng], {
            draggable: true,
            icon: dragPinDivIcon(leaflet),
          })
          .addTo(map)
        marker.on('dragend', () => {
          const pos = marker.getLatLng()
          onMoveRef.current(clampLat(pos.lat), clampLng(pos.lng))
        })

        mapRef.current = map
        markerRef.current = marker
        window.requestAnimationFrame(() => {
          map.invalidateSize()
        })
      } catch {
        /* harita alanı boş kalır */
      }
    })()

    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  useEffect(() => {
    const marker = markerRef.current
    const map = mapRef.current
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
    if (marker) {
      const current = marker.getLatLng()
      if (
        Math.abs(current.lat - lat) > 1e-7 ||
        Math.abs(current.lng - lng) > 1e-7
      ) {
        marker.setLatLng([lat, lng])
      }
    }
    if (map && recenterKey > 0) {
      map.setView([lat, lng], Math.max(map.getZoom(), 16), { animate: true })
      window.requestAnimationFrame(() => {
        map.invalidateSize()
      })
    }
  }, [lat, lng, recenterKey])

  return (
    <div className="uygunpark-map-shell relative z-0 isolate flex flex-col gap-2">
      <div className="uygunpark-map-shell relative z-0 isolate">
        <div
          ref={hostRef}
          className="uygunpark-map relative z-0 isolate h-48 w-full overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-inner sm:h-56"
          role="application"
          aria-label="Park konumu haritası. Pini sürükleyerek konumu ayarla."
        />
        {onLocate ? (
          <button
            type="button"
            className="absolute top-3 right-3 z-[1000] min-h-11 rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-semibold text-accent-dark shadow-md backdrop-blur active:scale-95 disabled:opacity-60"
            disabled={locating}
            onClick={() => void onLocate()}
          >
            {locating ? 'Konum alınıyor…' : 'Pini konuma taşı'}
          </button>
        ) : null}
      </div>
      <p className="text-xs text-muted">
        ©{' '}
        <a
          className="underline"
          href="https://www.openstreetmap.org/copyright"
          rel="noreferrer"
          target="_blank"
        >
          OpenStreetMap
        </a>{' '}
        katkıda bulunanlar · Pini sürükleyerek düzelt
      </p>
    </div>
  )
}
