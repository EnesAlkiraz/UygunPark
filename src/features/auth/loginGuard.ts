const WINDOW_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 8
const attempts = new Map<string, number[]>()

export function registerLoginAttempt(email: string): boolean {
  const now = Date.now()
  const recent = (attempts.get(email) ?? []).filter((stamp) => now - stamp < WINDOW_MS)
  if (recent.length >= MAX_ATTEMPTS) {
    attempts.set(email, recent)
    return false
  }
  recent.push(now)
  attempts.set(email, recent)
  return true
}

export function clearLoginAttempts(email: string): void {
  attempts.delete(email)
}

export function resetLoginAttemptsForTests(): void {
  attempts.clear()
}
