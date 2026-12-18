import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from './redirect'

describe('safeRedirectPath', () => {
  it('yalnızca aynı kökten yolları kabul eder', () => {
    expect(safeRedirectPath('/profil')).toBe('/profil')
    expect(safeRedirectPath('/profil/olustur')).toBe('/profil/olustur')
  })

  it('dış ve auth yollarını reddeder', () => {
    expect(safeRedirectPath('https://evil.example/x')).toBe('/profil')
    expect(safeRedirectPath('//evil.example')).toBe('/profil')
    expect(safeRedirectPath('/giris')).toBe('/profil')
    expect(safeRedirectPath('/kayit')).toBe('/profil')
    expect(safeRedirectPath(null)).toBe('/profil')
  })
})
