import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from './redirect'

describe('safeRedirectPath', () => {
  it('yalnızca aynı kökten yolları kabul eder', () => {
    expect(safeRedirectPath('/profil')).toBe('/profil')
    expect(safeRedirectPath('/profil/olustur')).toBe('/profil/olustur')
  })

  it('dış ve auth yollarını reddeder', () => {
    expect(safeRedirectPath('https://evil.example/x')).toBe('/harita')
    expect(safeRedirectPath('//evil.example')).toBe('/harita')
    expect(safeRedirectPath('/giris')).toBe('/harita')
    expect(safeRedirectPath('/kayit')).toBe('/harita')
    expect(safeRedirectPath(null)).toBe('/harita')
    expect(safeRedirectPath(undefined)).toBe('/harita')
  })
})
