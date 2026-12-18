const STORAGE_KEY = 'uygunpark_intro_seen_v1'

export function hasSeenIntro(): boolean {
  if (typeof localStorage === 'undefined') return true
  return localStorage.getItem(STORAGE_KEY) === '1'
}

export function markIntroSeen(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, '1')
}