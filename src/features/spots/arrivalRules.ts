import { PIN_ACCURACY_M } from '@/features/spots/constants'

export const ARRIVAL_MAX_DISTANCE_M = 30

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

export function arrivalAccuracyIssue(accuracyM: number): string | null {
  if (!Number.isFinite(accuracyM) || accuracyM < 0 || accuracyM > PIN_ACCURACY_M) {
    return `Konum doğruluğu ${PIN_ACCURACY_M} m içinde olmalıdır.`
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
    return `Hedefe ${Math.round(distanceM)} m uzaktasınız (en fazla ${ARRIVAL_MAX_DISTANCE_M} m).`
  }
  return null
}

export function demoArrivalBypassAllowed(): boolean {
  return import.meta.env.DEV
}