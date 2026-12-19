import { describe, expect, it } from 'vitest'
import {
  arrivalAccuracyIssue,
  arrivalDistanceIssue,
  haversineDistanceM,
} from '@/features/spots/arrivalRules'

describe('varış kuralları', () => {
  it('100 m içinde kabul eder, dışında reddeder', () => {
    const spotLat = 41.01
    const spotLng = 28.97
    const nearLat = spotLat + 0.0004
    expect(haversineDistanceM(spotLat, spotLng, nearLat, spotLng)).toBeLessThan(100)
    expect(arrivalDistanceIssue(nearLat, spotLng, spotLat, spotLng, false)).toBeNull()
    const farLat = spotLat + 0.01
    expect(arrivalDistanceIssue(farLat, spotLng, spotLat, spotLng, false)).toMatch(/uzaktasınız, yaklaşın/)
  })

  it('GPS doğruluğu 50 m sınırını uygular', () => {
    expect(arrivalAccuracyIssue(40)).toBeNull()
    expect(arrivalAccuracyIssue(51)).toMatch(/doğruluğu/)
    expect(arrivalAccuracyIssue(-1)).toMatch(/doğruluğu/)
    expect(arrivalAccuracyIssue(Number.NaN)).toMatch(/doğruluğu/)
    expect(arrivalAccuracyIssue(97, 150)).toBeNull()
  })

  it('bypass mesafe kontrolünü kapatır', () => {
    expect(arrivalDistanceIssue(0, 0, 41, 29, true)).toBeNull()
  })
})