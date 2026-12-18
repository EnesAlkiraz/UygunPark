import { describe, expect, it } from 'vitest'
import { parsePublicEnv } from './env'

describe('parsePublicEnv', () => {
  it('boş ortamda istemciyi yapılandırmaz', () => {
    expect(parsePublicEnv({})).toEqual({
      supabaseUrl: null,
      publishableKey: null,
      configured: false,
    })
  })

  it('publishable key ile yapılandırmayı kabul eder', () => {
    expect(
      parsePublicEnv({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_demo',
      }),
    ).toEqual({
      supabaseUrl: 'https://example.supabase.co',
      publishableKey: 'sb_publishable_demo',
      configured: true,
    })
  })

  it('gizli anahtarı reddeder', () => {
    expect(() =>
      parsePublicEnv({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_demo',
      }),
    ).toThrow(/publishable key/i)

    expect(() =>
      parsePublicEnv({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'service_role_demo',
      }),
    ).toThrow(/publishable key/i)
  })
})
