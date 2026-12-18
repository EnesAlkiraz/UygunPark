import { describe, expect, it } from 'vitest'
import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_ID } from '@/features/admin/constants'
import { demoIsAdminUser } from '@/features/admin/adminRole'
import { resetDemoUserStateForTests } from '@/features/admin/demoUserState'
import {
  adminCloseDemoSpot,
  adminSuspendDemoUser,
  fetchDemoModerationDashboard,
  listDemoAuditTail,
  resetDemoModerationForTests,
} from '@/features/admin/mockModeration'
import { creditDemoTokensForTests, redeemDemoReward, resetDemoRewardsForTests } from '@/features/rewards/mockRewards'
import { resetDemoSpotsForTests, shareDemoSpot } from '@/features/spots/mockSpots'

const USER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

describe('demo yönetim', () => {
  it('yalnızca admin rolü tanır', () => {
    expect(demoIsAdminUser(DEMO_ADMIN_EMAIL, DEMO_ADMIN_ID)).toBe(true)
    expect(demoIsAdminUser('user@test.com', USER)).toBe(false)
  })

  it('askıya alınan kullanıcı kilit ve ödül işlemi yapamaz', async () => {
    resetDemoModerationForTests()
    resetDemoUserStateForTests()
    resetDemoRewardsForTests()
    resetDemoSpotsForTests()

    await adminSuspendDemoUser(DEMO_ADMIN_ID, DEMO_ADMIN_EMAIL, USER, 'test', crypto.randomUUID())

    await expect(
      shareDemoSpot({
        userId: USER,
        idempotencyKey: crypto.randomUUID(),
        vehicleClass: 'car',
        lengthBand: 'lt_4m',
        fillEtaMinutes: 5,
        lat: 41.02,
        lng: 29.02,
        accuracyM: 12,
        width: 400,
        height: 300,
        blob: new Blob([new Uint8Array(120)], { type: 'image/jpeg' }),
      }),
    ).rejects.toThrow(/reddedildi/i)

    creditDemoTokensForTests(USER, 20)
    await expect(
      redeemDemoReward(USER, 'b1000000-0000-4000-8000-000000000002', crypto.randomUUID()),
    ).rejects.toThrow(/reddedildi/i)
  })

  it('admin ilan kaldırma denetim kaydı yazar', async () => {
    resetDemoModerationForTests()
    resetDemoUserStateForTests()
    resetDemoRewardsForTests()
    resetDemoSpotsForTests()

    const spot = await shareDemoSpot({
      userId: DEMO_ADMIN_ID,
      idempotencyKey: crypto.randomUUID(),
      vehicleClass: 'car',
      lengthBand: 'lt_4m',
      fillEtaMinutes: 5,
      lat: 41.01,
      lng: 29.01,
      accuracyM: 10,
      width: 400,
      height: 300,
      blob: new Blob([new Uint8Array(100)], { type: 'image/jpeg' }),
    })

    await adminCloseDemoSpot(DEMO_ADMIN_ID, DEMO_ADMIN_EMAIL, spot.id, crypto.randomUUID())
    const audit = listDemoAuditTail(5)
    expect(audit.some((row) => row.action === 'spot_admin_closed')).toBe(true)
    expect(fetchDemoModerationDashboard().reports.length).toBe(0)
  })
})