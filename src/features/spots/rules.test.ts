import { describe, expect, it } from 'vitest'
import { clampLat, clampLng, resolveAccuracy, tileImageUrl } from '@/features/spots/location'
import { publishBlock } from '@/features/spots/rules'

describe('paylaşım kuralları', () => {
  it('aşırı enlem/boylamı kırpar', () => {
    expect(clampLat(95)).toBe(90)
    expect(clampLng(200)).toBe(180)
    expect(clampLat(Number.NaN)).toBe(0)
  })

  it('pin doğruluğunu 50 m ile sınırlar', () => {
    expect(resolveAccuracy('gps', 12)).toBe(12)
    expect(resolveAccuracy('gps', 80)).toBe(50)
    expect(resolveAccuracy('pin', 1)).toBe(50)
  })

  it('tile şablonu yoksa adres üretmez', () => {
    expect(tileImageUrl('', 41, 29)).toBeNull()
    expect(tileImageUrl('https://tile.example/{z}/{x}/{y}.png', 0, 0)).toBe(
      'https://tile.example/16/32768/32768.png',
    )
  })

  it('günlük tavan ve bekleme süresini tutar', () => {
    const now = 1_000_000
    expect(publishBlock(now, [now - 1000])).toBe('Kısa süre bekleyin.')
    expect(publishBlock(now, [now - 30_000])).toBeNull()
    const today = [0, 1, 2, 3, 4].map((item) => now - 60_000 - item)
    expect(publishBlock(now, today)).toBe('Günlük ilan sınırına ulaşıldı.')
  })
})
