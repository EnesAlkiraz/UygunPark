import { useEffect, useRef } from 'react'
import type { LatLngBounds, Map as LeafletMap } from 'leaflet'
import { readTileUrlTemplate } from '@/features/spots/mapConfig'
import { DEFAULT_PIN } from '@/features/spots/constants'
import { formatAgeMinutes, type MapBounds, type RankedSpot } from '@/features/spots/searchLogic'

type SpotMapProps = {
  centerLat: number
  centerLng: number
  spots: RankedSpot[]
  selectedId: string | null
  serverNowMs: number
  onBoundsChange: (bounds: MapBounds) => void
  onSelect: (id: string) => void
  onMapError: () => void
  className?: string
}

function boundsToPayload(bounds: LatLngBounds): MapBounds {
  return {
    south: bounds.getSouth(),
    west: bounds.getWest(),
    north: bounds.getNorth(),
    east: bounds.getEast(),
  }
}

function pinHtml(spot: RankedSpot, selected: boolean, serverNowMs: number): string {
  const age = formatAgeMinutes(spot.createdAt, serverNowMs)
  const timeLabel = age === 'Az önce' ? 'Şimdi' : age
  const scale = selected ? '1.12' : '1'
  return `<div style="display:flex;flex-direction:column;align-items:center;transform:scale(${scale});transform-origin:center bottom">
    <motion-pin style="display:flex;width:28px;height:28px;border-radius:9999px;background:linear-gradient(145deg,#10B981,#059669);border:2.5px solid #fff;box-shadow:0 4px 12px rgba(16,185,129,.45);align-items:center;justify-content:center;font-weight:700;font-size:13px;color:#fff;font-family:system-ui,sans-serif">P</motion-pin>
    <span style="margin-top:2px;padding:1px 6px;border-radius:9999px;background:#0f172a;color:#fff;font-size:9px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.2)">${timeLabel}</span>
  </div>`
}

export function SpotMap({
  centerLat,
  centerLng,
  spots,
  selectedId,
  serverNowMs,
  onBoundsChange,
  onSelect,
  onMapError,
  className,
}: SpotMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerLayerRef = useRef<import('leaflet').LayerGroup | null>(null)
  const onBoundsChangeRef = useRef(onBoundsChange)
  const onMapErrorRef = useRef(onMapError)

  useEffect(() => {
    onBoundsChangeRef.current = onBoundsChange
    onMapErrorRef.current = onMapError
  }, [onBoundsChange, onMapError])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const leaflet = await import('leaflet')
        await import('leaflet/dist/leaflet.css')
        if (cancelled || !hostRef.current || mapRef.current) return

        const map = leaflet.map(hostRef.current, {
          center: [centerLat || DEFAULT_PIN.lat, centerLng || DEFAULT_PIN.lng],
          zoom: 15,
          zoomControl: false,
        })
        leaflet
          .tileLayer(readTileUrlTemplate(), {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
          })
          .addTo(map)
        leaflet.control.zoom({ position: 'bottomright' }).addTo(map)

        const markers = leaflet.layerGroup().addTo(map)
        mapRef.current = map
        markerLayerRef.current = markers

        map.on('moveend', () => {
          onBoundsChangeRef.current(boundsToPayload(map.getBounds()))
        })
        onBoundsChangeRef.current(boundsToPayload(map.getBounds()))
      } catch {
        onMapErrorRef.current()
      }
    })()

    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      markerLayerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void (async () => {
      const map = mapRef.current
      const layer = markerLayerRef.current
      if (!map || !layer) return
      const leaflet = await import('leaflet')
      layer.clearLayers()
      for (const spot of spots) {
        const selected = spot.id === selectedId
        const icon = leaflet.divIcon({
          className: 'spot-pin-icon',
          html: pinHtml(spot, selected, serverNowMs),
          iconSize: [36, 48],
          iconAnchor: [18, 42],
        })
        const marker = leaflet.marker([spot.lat, spot.lng], { icon })
        marker.on('click', () => onSelect(spot.id))
        if (selected) marker.setZIndexOffset(500)
        marker.addTo(layer)
      }
    })()
  }, [spots, selectedId, onSelect, serverNowMs])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (Number.isFinite(centerLat) && Number.isFinite(centerLng)) {
      map.panTo([centerLat, centerLng], { animate: false })
    }
  }, [centerLat, centerLng])

  return (
    <div className={`relative flex flex-col ${className ?? ''}`}>
      <div
        ref={hostRef}
        className={className?.includes('flex-1') ? 'min-h-0 flex-1 w-full' : 'h-64 w-full sm:h-80'}
      />
      <p className="pointer-events-none absolute bottom-1 left-2 z-[400] rounded bg-surface/80 px-1.5 py-0.5 text-[10px] text-muted backdrop-blur-sm">
        ©{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
          OSM
        </a>
      </p>
    </div>
  )
}