import { beforeEach, describe, expect, it } from 'vitest'
import {
  mockGetSession,
  mockLoadProfile,
  mockRequestDeletion,
  mockSaveProfile,
  mockSignIn,
  mockSignOut,
  mockSignUp,
  mockVerifyEmail,
  resetMockAuthForTests,
} from './mockAuth'

describe('mockAuth', () => {
  beforeEach(() => {
    resetMockAuthForTests()
  })

  it('kayıt, doğrulama, giriş ve profil akışını yürütür', async () => {
    const signed = await mockSignUp({
      email: 'demo@uygunpark.test',
      password: '12345678',
      declaredAdult: true,
    })
    expect(signed.session).toBeNull()
    await expect(mockSignIn('demo@uygunpark.test', '12345678')).rejects.toThrow(/email not confirmed/i)

    const session = await mockVerifyEmail('demo@uygunpark.test')
    expect(session.user.emailVerified).toBe(true)

    await mockSaveProfile(session.user.id, {
      displayName: 'Demo',
      vehicleClass: 'suv',
      doorClearance: 'normal',
      declaredAdult: true,
    })
    const profile = await mockLoadProfile(session.user.id)
    expect(profile.displayName).toBe('Demo')
    expect(profile.vehicleClass).toBe('suv')
    expect(profile.consents).toHaveLength(2)

    await mockRequestDeletion(session.user.id)
    expect(await mockGetSession()).toBeNull()
  })

  it('çıkıştan sonra oturum döndürmez', async () => {
    await mockSignUp({ email: 'a@b.co', password: '12345678', declaredAdult: true })
    await mockVerifyEmail('a@b.co')
    await mockSignOut()
    expect(await mockGetSession()).toBeNull()
  })
})
