import { beforeEach, describe, expect, it } from 'vitest'
import { registerLoginAttempt, resetLoginAttemptsForTests } from './loginGuard'

describe('loginGuard', () => {
  beforeEach(() => {
    resetLoginAttemptsForTests()
  })

  it('sekiz denemeden sonra durur', () => {
    for (let index = 0; index < 8; index += 1) {
      expect(registerLoginAttempt('a@b.co')).toBe(true)
    }
    expect(registerLoginAttempt('a@b.co')).toBe(false)
  })
})
