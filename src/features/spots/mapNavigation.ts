export const MAP_APP_OPTIONS = ['google', 'apple', 'osm'] as const
export type MapApp = (typeof MAP_APP_OPTIONS)[number]

const STORAGE_KEY = 'uygunpark.mapApp'

export const MAP_APP_LABELS: Record<MapApp, string> = {
  google: 'Google Haritalar',
  apple: 'Apple Haritalar',
  osm: 'OpenStreetMap',
}

export function readMapApp(): MapApp {
  if (typeof localStorage === 'undefined') return 'google'
  const raw = localStorage.getItem(STORAGE_KEY)
  return MAP_APP_OPTIONS.includes(raw as MapApp) ? (raw as MapApp) : 'google'
}

export function saveMapApp(value: MapApp): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, value)
}

export function directionsUrl(app: MapApp, lat: number, lng: number): string {
  const encoded = `${lat},${lng}`
  if (app === 'apple') {
    return `https://maps.apple.com/?daddr=${encoded}&dirflg=d`
  }
  if (app === 'osm') {
    return `https://www.openstreetmap.org/directions?to=${encoded}`
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`
}