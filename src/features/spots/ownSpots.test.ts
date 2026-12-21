import { describe, expect, it } from 'vitest'
import { ownSpotStatusLabel } from '@/features/spots/spotService'

describe('kendi ilan durumu', () => {
  it('durumları Türkçe yazar', () => {
    expect(ownSpotStatusLabel('open')).toBe('açık')
    expect(ownSpotStatusLabel('locked')).toBe('kilitli')
    expect(ownSpotStatusLabel('closed')).toBe('tamamlandı')
    expect(ownSpotStatusLabel('expired')).toBe('süresi doldu')
  })
})
