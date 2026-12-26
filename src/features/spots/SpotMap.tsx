import { useEffect, useRef, type ReactNode } from 'react'
import type { LatLngBounds, Map as LeafletMap, Marker } from 'leaflet'
import { readTileUrlTemplate } from '@/features/spots/mapConfig'
import { DEFAULT_PIN } from '@/features/spots/constants'
import {
  pinColorForRemaining,
  type MapBounds,
  type RankedSpot,
} from '@/features/spots/searchLogic'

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
  emptyOverlay?: ReactNode
}

function boundsToPayload(bounds: LatLngBounds): MapBounds {
  return {
    south: bounds.getSouth(),
    west: bounds.getWest(),
    north: bounds.getNorth(),
    east: bounds.getEast(),
  }
}

const PIN_HIT_PX = 44

function userDotIcon(leaflet: typeof import('leaflet')) {
  return leaflet.divIcon({
    className: '',
    html: `<span style="display:flex;width:${PIN_HIT_PX}px;height:${PIN_HIT_PX}px;align-items:center;justify-content:center"><span style="display:block;width:18px;height:18px;border-radius:9999px;border:3px solid #fff;background:#2563eb;box-shadow:0 0 0 8px rgba(37,99,235,.28),0 1px 6px rgba(0,0,0,.35)"></span></span>`,
    iconSize: [PIN_HIT_PX, PIN_HIT_PX],
    iconAnchor: [PIN_HIT_PX / 2, PIN_HIT_PX / 2],
  })
}

function spotPinIcon(
  leaflet: typeof import('leaflet'),
  color: string,
  selected: boolean,
) {
  const pin = selected ? 26 : 22
  return leaflet.divIcon({
    className: '',
    html: `<span style="display:flex;width:${PIN_HIT_PX}px;height:${PIN_HIT_PX}px;align-items:center;justify-content:center"><span style="display:block;width:${pin}px;height:${pin}px;border-radius:9999px;border:3px solid #fff;background:${color};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span></span>`,
    iconSize: [PIN_HIT_PX, PIN_HIT_PX],
    iconAnchor: [PIN_HIT_PX / 2, PIN_HIT_PX / 2],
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
  emptyOverlay = null,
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
        map.attributionControl?.setPrefix(false)
        leaflet
          .tileLayer(readTileUrlTemplate(), {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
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
        if (
          uLat !== null &&
          uLng !== null &&
          Number.isFinite(uLat) &&
          Number.isFinite(uLng)
        ) {
          userMarkerRef.current = leaflet
            .marker([uLat, uLng], {
              icon: userDotIcon(leaflet),
              zIndexOffset: 800,
              interactive: false,
            })
            .addTo(map)
        }
        for (const spot of spotsRef.current) {
          const color = pinColorForRemaining(spot.remainingMinutes)
          const selected = spot.id === selectedIdRef.current
          const marker = leaflet.marker([spot.lat, spot.lng], {
            icon: spotPinIcon(leaflet, color, selected),
          })
          marker.on('click', () => onSelectRef.current(spot.id))
          if (selected) marker.setZIndexOffset(500)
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
        const selected = spot.id === selectedId
        const marker = leaflet.marker([spot.lat, spot.lng], {
          icon: spotPinIcon(leaflet, color, selected),
        })
        marker.on('click', () => onSelect(spot.id))
        if (selected) marker.setZIndexOffset(500)
        marker.addTo(layer)
      }
    })()
  }, [spots, selectedId, onSelect])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (Number.isFinite(centerLat) && Number.isFinite(centerLng)) {
      map.setView([centerLat, centerLng], Math.max(map.getZoom(), 15), {
        animate: true,
      })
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
      if (
        lat === null ||
        lng === null ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        userMarkerRef.current?.remove()
        userMarkerRef.current = null
        return
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng([lat, lng])
        return
      }
      userMarkerRef.current = leaflet
        .marker([lat, lng], {
          icon: userDotIcon(leaflet),
          zIndexOffset: 800,
          interactive: false,
        })
        .addTo(map)
    })()
  }, [userLat, userLng, locateNonce])

  return (
    <div className="uygunpark-map-shell relative z-0 isolate mx-4 flex flex-col gap-2 overflow-hidden rounded-2xl">
      <div className="relative z-0 isolate overflow-hidden rounded-2xl">
        <div
          ref={hostRef}
          className="uygunpark-map relative z-0 isolate h-[58dvh] min-h-[360px] max-h-[560px] w-full shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 sm:h-[28rem] sm:min-h-0 sm:max-h-none"
        />
        {emptyOverlay ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-8 z-[500]">
            {emptyOverlay}
          </div>
        ) : null}
      </div>
      <ul
        className="flex max-w-full items-center gap-2 overflow-x-auto rounded-full border border-slate-200/80 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-ink shadow-sm backdrop-blur"
        aria-label="Pin renkleri"
      >
        <li className="inline-flex shrink-0 items-center gap-1.5">
          <span className="size-2 rounded-full bg-accent" aria-hidden />
          10 dk üzeri
        </li>
        <li className="inline-flex shrink-0 items-center gap-1.5">
          <span className="size-2 rounded-full bg-amber-500" aria-hidden />
          5–10 dk
        </li>
        <li className="inline-flex shrink-0 items-center gap-1.5">
          <span className="size-2 rounded-full bg-orange-500" aria-hidden />
          5 dk altı
        </li>
        {userLat !== null && userLng !== null ? (
          <li className="inline-flex shrink-0 items-center gap-1.5">
            <span className="size-2 rounded-full bg-blue-600" aria-hidden />
            Konumun
          </li>
        ) : null}
      </ul>
    </div>
  )
}
