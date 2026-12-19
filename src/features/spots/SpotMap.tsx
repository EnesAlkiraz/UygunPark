import { useEffect, useRef } from 'react'
import type { LatLngBounds, Map as LeafletMap, Marker } from 'leaflet'
import { readTileUrlTemplate } from '@/features/spots/mapConfig'
import { DEFAULT_PIN } from '@/features/spots/constants'
import { pinColorForRemaining, type MapBounds, type RankedSpot } from '@/features/spots/searchLogic'

type SpotMapProps = {
  centerLat: number
  centerLng: number
  spots: RankedSpot[]
  selectedId: string | null
  userLat?: number | null
  userLng?: number | null
  locateNonce?: number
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

function userDotIcon(leaflet: typeof import('leaflet')) {
  return leaflet.divIcon({
    className: '',
    html: `<span style="display:block;width:18px;height:18px;border-radius:9999px;border:3px solid #fff;background:#2563eb;box-shadow:0 0 0 8px rgba(37,99,235,.28),0 1px 6px rgba(0,0,0,.35)"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

export function SpotMap({
  centerLat,
  centerLng,
  spots,
  selectedId,
  userLat = null,
  userLng = null,
  locateNonce = 0,
  onBoundsChange,
  onSelect,
  onMapError,
}: SpotMapProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerLayerRef = useRef<import('leaflet').LayerGroup | null>(null)
  const userMarkerRef = useRef<Marker | null>(null)
  const leafletRef = useRef<typeof import('leaflet') | null>(null)
  const onBoundsChangeRef = useRef(onBoundsChange)
  const onMapErrorRef = useRef(onMapError)
  const viewRef = useRef({ lat: centerLat, lng: centerLng })
  const userRef = useRef({ lat: userLat, lng: userLng })
  const spotsRef = useRef(spots)
  const selectedIdRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)

  useEffect(() => {
    onBoundsChangeRef.current = onBoundsChange
    onMapErrorRef.current = onMapError
  }, [onBoundsChange, onMapError])

  useEffect(() => {
    viewRef.current = { lat: centerLat, lng: centerLng }
    userRef.current = { lat: userLat, lng: userLng }
    spotsRef.current = spots
    selectedIdRef.current = selectedId
    onSelectRef.current = onSelect
  }, [centerLat, centerLng, userLat, userLng, spots, selectedId, onSelect])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const leaflet = await import('leaflet')
        await import('leaflet/dist/leaflet.css')
        if (cancelled || !hostRef.current || mapRef.current) return

        leafletRef.current = leaflet
        const startLat = viewRef.current.lat || DEFAULT_PIN.lat
        const startLng = viewRef.current.lng || DEFAULT_PIN.lng
        const map = leaflet.map(hostRef.current, {
          center: [startLat, startLng],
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

        const latest = viewRef.current
        if (Number.isFinite(latest.lat) && Number.isFinite(latest.lng)) {
          map.setView([latest.lat, latest.lng], 15)
        }
        const uLat = userRef.current.lat
        const uLng = userRef.current.lng
        if (uLat !== null && uLng !== null && Number.isFinite(uLat) && Number.isFinite(uLng)) {
          userMarkerRef.current = leaflet
            .marker([uLat, uLng], { icon: userDotIcon(leaflet), zIndexOffset: 800, interactive: false })
            .addTo(map)
        }
        for (const spot of spotsRef.current) {
          const color = pinColorForRemaining(spot.remainingMinutes)
          const icon = leaflet.divIcon({
            className: '',
            html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;border:2px solid #fff;background:${color};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
            iconSize: [14, 14],
            iconAnchor: [7, 7],
          })
          const marker = leaflet.marker([spot.lat, spot.lng], { icon })
          marker.on('click', () => onSelectRef.current(spot.id))
          if (spot.id === selectedIdRef.current) marker.setZIndexOffset(500)
          marker.addTo(markers)
        }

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
      userMarkerRef.current = null
    }
    // yalnızca ilk kurulum
  }, [])

  useEffect(() => {
    void (async () => {
      const map = mapRef.current
      const layer = markerLayerRef.current
      if (!map || !layer) return
      const leaflet = leafletRef.current ?? (await import('leaflet'))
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
  }, [centerLat, centerLng, locateNonce])

  useEffect(() => {
    void (async () => {
      const map = mapRef.current
      if (!map) return
      const leaflet = leafletRef.current ?? (await import('leaflet'))
      const lat = userRef.current.lat
      const lng = userRef.current.lng
      if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        userMarkerRef.current?.remove()
        userMarkerRef.current = null
        return
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([lat, lng])
        return
      }
      userMarkerRef.current = leaflet
        .marker([lat, lng], { icon: userDotIcon(leaflet), zIndexOffset: 800, interactive: false })
        .addTo(map)
    })()
  }, [userLat, userLng, locateNonce])

  return (
    <div className="flex flex-col gap-1 px-4">
      <div ref={hostRef} className="h-64 w-full rounded-md border border-muted/30 sm:h-80" />
      <p className="text-xs text-muted">
        ©{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
          OpenStreetMap
        </a>{' '}
        katkıda bulunanlar
        {userLat !== null && userLng !== null ? ' · Mavi nokta konumunuz' : ''}
      </p>
    </div>
  )
}
