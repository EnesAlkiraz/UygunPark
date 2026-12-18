const KEY = 'uygunpark.pending-email'

function store(): Storage | null {
  if (typeof sessionStorage === 'undefined') return null
  return sessionStorage
}

export function setPendingEmail(email: string): void {
  store()?.setItem(KEY, email)
}

export function getPendingEmail(): string {
  return store()?.getItem(KEY) ?? ''
}

export function clearPendingEmail(): void {
  store()?.removeItem(KEY)
}
