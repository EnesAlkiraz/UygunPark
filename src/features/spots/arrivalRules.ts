import { PIN_ACCURACY_M } from '@/features/spots/constants'

export const ARRIVAL_MAX_DISTANCE_M = 100
export const DEMO_ARRIVAL_ACCURACY_M = 150

export function arrivalAccuracyLimitM(demo: boolean): number {
  return demo ? DEMO_ARRIVAL_ACCURACY_M : PIN_ACCURACY_M
}

export function haversineDistanceM(
  latA: number,
  lngA: number,
  latB: number,
  lngB: number,
): number {
  const earthM = 6_371_000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(latB - latA)
  const dLng = toRad(lngB - lngA)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2
  return 2 * earthM * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function arrivalAccuracyIssue(accuracyM: number, maxM = PIN_ACCURACY_M): string | null {
  if (!Number.isFinite(accuracyM) || accuracyM < 0 || accuracyM > maxM) {
    return `Konum doğruluğu ${maxM} m içinde olmalıdır.`
  }
  return null
}

export function arrivalDistanceIssue(
  userLat: number,
  userLng: number,
  spotLat: number,
  spotLng: number,
  bypass: boolean,
): string | null {
  if (bypass) return null
  const distanceM = haversineDistanceM(userLat, userLng, spotLat, spotLng)
  if (distanceM > ARRIVAL_MAX_DISTANCE_M) {
    return `İlana ${Math.round(distanceM)} m uzaktasınız, yaklaşın.`
  }
  return null
}

export function demoArrivalBypassAllowed(): boolean {
  return import.meta.env.DEV
}