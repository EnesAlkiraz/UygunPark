import { beforeEach, describe, expect, it } from 'vitest'
import {
  cancelDemoReservation,
  getDemoActiveReservation,
  resetDemoReservationsForTests,
  startDemoDeparture,
} from '@/features/spots/mockReservations'
import { ensureDemoSearchSeed, resetDemoSpotsForTests } from '@/features/spots/mockSpots'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

describe('demo rezervasyon', () => {
  beforeEach(() => {
    resetDemoSpotsForTests()
    resetDemoReservationsForTests()
    ensureDemoSearchSeed(Date.parse('2026-12-18T12:00:00.000Z'))
  })

  it('kilit alır ve tek aktif kilit uygular', async () => {
    const now = Date.parse('2026-12-18T12:00:00.000Z')
    const spotId = 'demo-seed-car'
    const key = crypto.randomUUID()
    const row = await startDemoDeparture(USER, spotId, key, now)
    expect(row.spotId).toBe(spotId)
    expect(getDemoActiveReservation(USER, now)).not.toBeNull()
    await expect(startDemoDeparture(USER, 'demo-seed-suv', crypto.randomUUID(), now)).rejects.toThrow(
      'aktif',
    )
  })

  it('kendi ilanını ve çift kilidi reddeder', async () => {
    const now = Date.parse('2026-12-18T12:01:00.000Z')
    await expect(startDemoDeparture('demo-owner-car', 'demo-seed-car', crypto.randomUUID(), now)).rejects.toThrow(
      'Kendi',
    )
    await startDemoDeparture(USER, 'demo-seed-car', crypto.randomUUID(), now)
    await expect(startDemoDeparture(OTHER, 'demo-seed-car', crypto.randomUUID(), now)).rejects.toThrow(
      'kilitli',
    )
  })

  it('iptal sonrası yeniden kilit alınabilir', async () => {
    const now = Date.parse('2026-12-18T12:02:00.000Z')
    const first = await startDemoDeparture(USER, 'demo-seed-car', crypto.randomUUID(), now)
    await cancelDemoReservation(USER, first.id, crypto.randomUUID(), now)
    expect(getDemoActiveReservation(USER, now)).toBeNull()
    const again = await startDemoDeparture(USER, 'demo-seed-car', crypto.randomUUID(), now + 1000)
    expect(again.id).not.toBe(first.id)
  })

  it('süre dolunca kilit geçersiz sayılır', async () => {
    const now = Date.parse('2026-12-18T12:03:00.000Z')
    await startDemoDeparture(USER, 'demo-seed-car', crypto.randomUUID(), now)
    const later = now + 10 * 60_000 + 1
    expect(getDemoActiveReservation(USER, later)).toBeNull()
    const retry = await startDemoDeparture(USER, 'demo-seed-car', crypto.randomUUID(), later)
    expect(retry.status).toBe('active')
  })

  it('idempotent yeniden deneme aynı sonucu verir', async () => {
    const now = Date.parse('2026-12-18T12:04:00.000Z')
    const key = crypto.randomUUID()
    const first = await startDemoDeparture(USER, 'demo-seed-suv', key, now)
    const second = await startDemoDeparture(USER, 'demo-seed-suv', key, now + 500)
    expect(second.id).toBe(first.id)
  })
})