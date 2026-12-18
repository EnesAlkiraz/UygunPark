import { useEffect, useRef } from 'react'
import type { LatLngBounds, Map as LeafletMap } from 'leaflet'
import { readTileUrlTemplate } from '@/features/spots/mapConfig'
import { DEFAULT_PIN } from '@/features/spots/constants'
import { pinColorForRemaining, type MapBounds, type RankedSpot } from '@/features/spots/searchLogic'

type SpotMapProps = {
  centerLat: number
  centerLng: number
  spots: RankedSpot[]
  selectedId: string | null
  onBoundsChange: (bounds: MapBounds) => void
  onSelect: (id: string) => void
  onMapError: () => void
}

function boundsToPayload(bounds: LatLngBounds): MapBounds {
  return {
    south: bounds.getSouth(),
    west: bounds.getWest(),
    north: bounds.getNorth(),
    east: bounds.getEast(),
  }
}

export function SpotMap({
  centerLat,
  centerLng,
  spots,
  selectedId,
  onBoundsChange,
  onSelect,
  onMapError,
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
          zoomControl: true,
        })
        leaflet
          .tileLayer(readTileUrlTemplate(), {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
          })
          .addTo(map)

        const markers = leaflet.layerGroup().addTo(map)
        mapRef.current = map
        markerLayerRef.current = markers

        map.on('moveend', () => {
          onBoundsChangeRef.current(boundsToPayload(map.getBounds()))
        })
        onBoundsChangeRef.current(boundsToPayload(map.getBounds()))
        window.requestAnimationFrame(() => {
          map.invalidateSize()
        })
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
    // yalnızca ilk kurulum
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
        const color = pinColorForRemaining(spot.remainingMinutes)
        const icon = leaflet.divIcon({
          className: '',
          html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;border:2px solid #fff;background:${color};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        })
        const marker = leaflet.marker([spot.lat, spot.lng], { icon })
        marker.on('click', () => onSelect(spot.id))
        if (spot.id === selectedId) marker.setZIndexOffset(500)
        marker.addTo(layer)
      }
    })()
  }, [spots, selectedId, onSelect])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (Number.isFinite(centerLat) && Number.isFinite(centerLng)) {
      map.setView([centerLat, centerLng], Math.max(map.getZoom(), 15), { animate: true })
      window.requestAnimationFrame(() => {
        map.invalidateSize()
      })
    }
  }, [centerLat, centerLng])

  return (
    <div className="flex flex-col gap-1 px-4">
      <div ref={hostRef} className="h-64 w-full rounded-md border border-muted/30 sm:h-80" />
      <p className="text-xs text-muted">
        ©{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
          OpenStreetMap
        </a>{' '}
        katkıda bulunanlar
      </p>
    </div>
  )
}