import { describe, expect, it } from 'vitest'
import { PHOTO_MAX_EDGE } from '@/features/spots/constants'
import { encodedPhotoIssue, photoInputIssue } from '@/features/spots/photo'
import { photoStepUnlocked } from '@/features/spots/rules'

describe('fotoğraf kapısı', () => {
  it('ön seçimler bitmeden fotoğraf açılmaz', () => {
    expect(photoStepUnlocked({ vehicleClass: '', lengthBand: '', fillEtaMinutes: null })).toBe(false)
    expect(photoStepUnlocked({ vehicleClass: 'car', lengthBand: '', fillEtaMinutes: 5 })).toBe(false)
    expect(photoStepUnlocked({ vehicleClass: 'car', lengthBand: 'lt_4m', fillEtaMinutes: 10 })).toBe(true)
    expect(photoStepUnlocked({ vehicleClass: 'commercial', lengthBand: 'gt_4_5', fillEtaMinutes: 10 })).toBe(
      true,
    )
  })

  it('MIME, boyut ve çözünürlük sınırını uygular', () => {
    expect(photoInputIssue({ type: 'image/heic', size: 20 })).toBeNull()
    expect(photoInputIssue({ type: 'image/heif', size: 20, name: 'park.heif' })).toBeNull()
    expect(photoInputIssue({ type: 'image/gif', size: 20 })).toMatch(/Yalnızca/)
    expect(photoInputIssue({ type: 'image/jpeg', size: 9_000_000 })).toMatch(/boyutu/)
    expect(photoInputIssue({ type: 'image/png', size: 1000 })).toBeNull()
    expect(encodedPhotoIssue({ type: 'image/png', size: 100, width: 10, height: 10 })).toMatch(/yeniden kodlanamadı/)
    expect(
      encodedPhotoIssue({ type: 'image/jpeg', size: 100, width: PHOTO_MAX_EDGE + 1, height: 10 }),
    ).toMatch(/Çözünürlük/)
  })
})
