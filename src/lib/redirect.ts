const blockedPrefixes = ['/giris', '/kayit', '/parola-unuttum', '/auth/geri']

export function safeRedirectPath(value: unknown, fallback = '/harita'): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('://')) {
    return fallback
  }
  if (blockedPrefixes.some((prefix) => value === prefix || value.startsWith(`${prefix}/`))) {
    return fallback
  }
  return value
}

export function authRedirectUrl(path: string): string {
  const origin = window.location.origin
  const target = path.startsWith('/') ? path : `/${path}`
  return `${origin}${target}`
}

export function isSameOriginUrl(url: string): boolean {
  try {
    return new URL(url, window.location.origin).origin === window.location.origin
  } catch {
    return false
  }
}
