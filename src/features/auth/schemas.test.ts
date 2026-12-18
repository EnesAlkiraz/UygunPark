import { describe, expect, it } from 'vitest'
import { deleteAccountSchema, loginSchema, profileSchema, registerSchema } from './schemas'

describe('auth/profile schemas', () => {
  it('kayıtta ayrı onayları ister', () => {
    const result = registerSchema.safeParse({
      email: 'a@b.co',
      password: '12345678',
      passwordConfirm: '12345678',
      consentAydinlatma: false,
      consentKullanim: true,
      declaredAdult: true,
    })
    expect(result.success).toBe(false)
  })

  it('geçerli kaydı kabul eder', () => {
    const result = registerSchema.safeParse({
      email: 'a@b.co',
      password: '12345678',
      passwordConfirm: '12345678',
      consentAydinlatma: true,
      consentKullanim: true,
      declaredAdult: true,
    })
    expect(result.success).toBe(true)
  })

  it('girişte e-posta ister', () => {
    expect(loginSchema.safeParse({ email: 'yok', password: 'x' }).success).toBe(false)
  })

  it('profilde araç sınıfını doğrular', () => {
    expect(
      profileSchema.safeParse({
        displayName: 'Enes',
        vehicleClass: 'sedan',
        doorClearance: 'normal',
        declaredAdult: true,
      }).success,
    ).toBe(true)
    expect(
      profileSchema.safeParse({
        displayName: 'E',
        vehicleClass: 'sedan',
        doorClearance: 'normal',
        declaredAdult: true,
      }).success,
    ).toBe(false)
  })

  it('hesap silmede SIL ister', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'sil' }).success).toBe(false)
    expect(deleteAccountSchema.safeParse({ confirm: 'SIL' }).success).toBe(true)
  })
})
