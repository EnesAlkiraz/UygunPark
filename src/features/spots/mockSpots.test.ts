import { beforeEach, describe, expect, it } from 'vitest'
import {
  cancelDemoSpot,
  demoPhotoCountForTests,
  demoRewardCountForTests,
  installShareFaultForTests,
  reportDemoSpot,
  resetDemoSpotsForTests,
  shareDemoSpot,
  type ShareDraft,
} from '@/features/spots/mockSpots'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

function draft(over: Partial<ShareDraft> = {}): ShareDraft {
  return {
    userId: USER,
    idempotencyKey: crypto.randomUUID(),
    vehicleClass: 'car',
    lengthBand: 'lt_4m',
    fillEtaMinutes: 10,
    lat: 41.01,
    lng: 28.97,
    accuracyM: 50,
    width: 640,
    height: 480,
    blob: new Blob([new Uint8Array(32)], { type: 'image/jpeg' }),
    ...over,
  }
}

describe('demo ilan', () => {
  beforeEach(() => {
    resetDemoSpotsForTests()
  })

  it('ilanı open açar, jeton yazmaz, fotoğrafı bağlar', async () => {
    const key = crypto.randomUUID()
    const spot = await shareDemoSpot(draft({ idempotencyKey: key }), 1_700_000_000_000)
    expect(spot.status).toBe('open')
    expect(spot.tokensAwarded).toBe(0)
    expect(demoRewardCountForTests()).toBe(0)
    expect(spot.photoPath).toBe(`${USER}/${key}.jpg`)
    expect(spot.lat).toBe(41.01)
    expect(spot.lng).toBe(28.97)
    expect(spot.signedUrl).toContain('exp=')
    const again = await shareDemoSpot(draft({ idempotencyKey: key }), 1_700_000_001_000)
    expect(again.id).toBe(spot.id)
    expect(demoPhotoCountForTests()).toBe(1)
  })

  it('bekleme, günlük sınır ve hatalı kayıt temizliğini uygular', async () => {
    let now = Date.parse('2026-12-18T08:00:00.000Z')
    await shareDemoSpot(draft(), now)
    await expect(shareDemoSpot(draft(), now + 1000)).rejects.toThrow('Kısa süre bekleyin.')

    now += 21_000
    for (let index = 0; index < 4; index += 1) {
      await shareDemoSpot(draft(), now)
      now += 21_000
    }
    await expect(shareDemoSpot(draft(), now)).rejects.toThrow('Günlük ilan sınırına ulaşıldı.')

    installShareFaultForTests('insert')
    const before = demoPhotoCountForTests()
    await expect(shareDemoSpot(draft(), now + 86_400_000)).rejects.toThrow('kayıt başarısız')
    expect(demoPhotoCountForTests()).toBe(before)
  })

  it('yalnızca sahip iptal eder; tek bildirim ilanı kapatmaz', async () => {
    const spot = await shareDemoSpot(draft(), Date.parse('2026-12-18T10:00:00.000Z'))
    await expect(cancelDemoSpot(OTHER, spot.id)).rejects.toThrow('İlan iptal edilemedi.')
    await reportDemoSpot(USER, spot.id, crypto.randomUUID())
    expect(demoRewardCountForTests()).toBe(0)
    const closed = await cancelDemoSpot(USER, spot.id)
    expect(closed.status).toBe('closed')
    expect(demoPhotoCountForTests()).toBe(0)
    const again = await cancelDemoSpot(USER, spot.id)
    expect(again.status).toBe('closed')
  })
})
