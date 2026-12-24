import { describe, expect, it } from 'vitest'
import {
  awardDemoArrivalRewards,
  creditDemoTokensForTests,
  pairWouldBlockForTests,
  redeemDemoReward,
  resetDemoRewardsForTests,
  demoBalance,
} from '@/features/rewards/mockRewards'
import { canonicalPair } from '@/features/rewards/tokenRules'
import { ensureDemoSearchSeed, resetDemoSpotsForTests } from '@/features/spots/mockSpots'

const PARKER = '11111111-1111-4111-8111-111111111111'
const OWNER_A = 'demo-owner-car'
const REWARD_YEMEK = 'b1000000-0000-4000-8000-000000000002'

describe('demo jeton ve ödül', () => {
  it('varışta park 1 paylaş 2 yazar', () => {
    resetDemoSpotsForTests()
    resetDemoRewardsForTests()
    ensureDemoSearchSeed()
    awardDemoArrivalRewards(PARKER, 'demo-seed-car', 'res-1', Date.now())
    expect(demoBalance(PARKER)).toBe(1)
    expect(demoBalance(OWNER_A)).toBe(2)
  })

  it('aynı ilanda çift ödül vermez', () => {
    resetDemoRewardsForTests()
    ensureDemoSearchSeed()
    awardDemoArrivalRewards(PARKER, 'demo-seed-car', 'res-a', Date.now())
    expect(() => awardDemoArrivalRewards('other-user', 'demo-seed-car', 'res-b', Date.now())).toThrow()
  })

  it('canonical çift ters yönü birleştirir', () => {
    const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    expect(canonicalPair(a, b)).toEqual(canonicalPair(b, a))
  })

  it('24 saat içinde aynı canonical çifti bloklar (ters yön dahil)', () => {
    resetDemoRewardsForTests()
    ensureDemoSearchSeed()
    const now = Date.now()
    awardDemoArrivalRewards(PARKER, 'demo-seed-car', 'res-1', now)
    expect(pairWouldBlockForTests(PARKER, OWNER_A, now + 1)).toBe(true)
    expect(pairWouldBlockForTests(OWNER_A, PARKER, now + 1)).toBe(true)
  })

  it('yetersiz bakiyede kupon vermez', async () => {
    resetDemoRewardsForTests()
    await expect(redeemDemoReward(PARKER, REWARD_YEMEK, crypto.randomUUID())).rejects.toThrow()
  })

  it('kupon harcaması bakiyeden düşer', async () => {
    resetDemoRewardsForTests()
    creditDemoTokensForTests(PARKER, 25)
    expect(demoBalance(PARKER)).toBe(25)
    await redeemDemoReward(PARKER, REWARD_YEMEK, crypto.randomUUID())
    expect(demoBalance(PARKER)).toBe(5)
  })

  it('stok bitince ve idempotent tekrarda davranır', async () => {
    resetDemoRewardsForTests()
    creditDemoTokensForTests(PARKER, 60)
    const key = crypto.randomUUID()
    const first = await redeemDemoReward(PARKER, REWARD_YEMEK, key)
    const second = await redeemDemoReward(PARKER, REWARD_YEMEK, key)
    expect(second.couponCode).toBe(first.couponCode)
    await redeemDemoReward(PARKER, REWARD_YEMEK, crypto.randomUUID())
    await redeemDemoReward(PARKER, REWARD_YEMEK, crypto.randomUUID())
    await expect(redeemDemoReward(PARKER, REWARD_YEMEK, crypto.randomUUID())).rejects.toThrow()
  })
})