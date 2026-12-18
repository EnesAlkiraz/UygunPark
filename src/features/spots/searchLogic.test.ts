import { describe, expect, it } from 'vitest'
import {
  haversineMeters,
  pinColorForRemaining,
  rankSpots,
  remainingFillMinutes,
  type RawSpotRow,
} from '@/features/spots/searchLogic'

const baseRow = (id: string, lat: number, lng: number, fillEtaMinutes: 5 | 10 | 15): RawSpotRow => ({
  id,
  lat,
  lng,
  vehicleClass: 'car',
  lengthBand: 'm_4_to_4_5',
  fillEtaMinutes,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  photoUrl: '',
  photoPath: '',
  ownerId: 'u1',
})

describe('arama sıralaması', () => {
  const serverNow = 12 * 60_000
  const bounds = { south: 40.9, west: 28.8, north: 41.1, east: 29.1 }
  const query = {
    bounds,
    centerLat: 41.0,
    centerLng: 29.0,
    radiusM: 10_000,
    serverNowMs: serverNow,
    limit: 10,
    offset: 0,
  }

  it('5 dk altı kalanları mesafeye göre en alta indirir', () => {
    const rows: RawSpotRow[] = [
      {
        ...baseRow('near-expire', 41.001, 29.001, 10),
        createdAt: new Date(serverNow - 9.5 * 60_000).toISOString(),
      },
      {
        ...baseRow('far-fresh', 41.02, 29.02, 15),
        createdAt: new Date(serverNow - 2 * 60_000).toISOString(),
      },
    ]
    const { items } = rankSpots(rows, query)
    expect(items[0]?.id).toBe('far-fresh')
    expect(items[1]?.id).toBe('near-expire')
  })

  it('kalan süre ve pin rengi eşiklerini uygular', () => {
    const created = serverNow - 6 * 60_000
    expect(remainingFillMinutes(10, new Date(created).toISOString(), serverNow)).toBe(4)
    expect(pinColorForRemaining(11)).toBe('#10B981')
    expect(pinColorForRemaining(7)).toBe('#F59E0B')
    expect(pinColorForRemaining(3)).toBe('#F97316')
  })

  it('mesafe hesabı sıfır değildir', () => {
    expect(haversineMeters(41, 29, 41.001, 29.001)).toBeGreaterThan(100)
  })
})