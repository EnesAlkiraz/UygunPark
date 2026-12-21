import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  LocationError,
  formatCoord,
  locationUserMessage,
  readLastKnownFix,
  saveLastKnownFix,
} from '@/features/spots/location'

const memory = new Map<string, string>()

describe('konum yardımcıları', () => {
  beforeEach(() => {
    memory.clear()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memory.set(key, value)
        },
        removeItem: (key: string) => {
          memory.delete(key)
        },
      },
    })
  })

  afterEach(() => {
    memory.clear()
  })

  it('izin reddini anlaşılır mesaja çevirir', () => {
    expect(locationUserMessage(new LocationError('denied', ''))).toMatch(/izni verilmedi/i)
    expect(locationUserMessage(new LocationError('timeout', ''))).toMatch(/zaman aşımı/i)
  })

  it('son bilinen konumu saklar ve okur', () => {
    saveLastKnownFix({ lat: 39.92, lng: 32.85, accuracyM: 18 })
    expect(readLastKnownFix()).toEqual({ lat: 39.92, lng: 32.85, accuracyM: 18 })
    expect(memory.get('lastKnownLocation')).toContain('39.92')
    expect(formatCoord(39.92, 32.85)).toBe('39.92000, 32.85000')
  })
})
