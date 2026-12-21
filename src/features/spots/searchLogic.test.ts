import { describe, expect, it } from 'vitest'
import {
  formatDistance,
  formatLockRemaining,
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

  it('ilanları en yakından en uzağa sıralar', () => {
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
    expect(items[0]?.id).toBe('near-expire')
    expect(items[1]?.id).toBe('far-fresh')
  })

  it('10 km dışındaki ilanları eler', () => {
    const rows: RawSpotRow[] = [
      baseRow('near', 41.01, 29.01, 15),
      baseRow('far', 41.2, 29.2, 15),
    ]
    const { items } = rankSpots(rows, { ...query, radiusM: 10_000 })
    expect(items.map((item) => item.id)).toEqual(['near'])
  })

  it('mesafeyi okunaklı yazar', () => {
    expect(formatDistance(120)).toBe('120 m')
    expect(formatDistance(2400)).toBe('2,4 km')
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

  it('kilit süresini dakika olarak yazar', () => {
    expect(formatLockRemaining(600_000)).toBe('10 dk kaldı')
    expect(formatLockRemaining(60_000)).toBe('1 dk kaldı')
    expect(formatLockRemaining(59_000)).toBe("1 dk'dan az kaldı")
    expect(formatLockRemaining(0)).toBe('süresi doldu')
  })
})