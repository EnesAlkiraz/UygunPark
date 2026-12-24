export const PARK_EARN = 1
export const SHARE_EARN = 2
export const DAILY_EARN_CAP = 5
export const PAIR_WINDOW_MS = 24 * 60 * 60 * 1000
export const TOKEN_TL_VALUE = 10

export function rewardTlValue(tokenCost: number): number {
  return tokenCost * TOKEN_TL_VALUE
}

export type LedgerKind = 'park_earn' | 'share_earn' | 'reward_spend' | 'reversal'

export function canonicalPair(a: string, b: string): { low: string; high: string } {
  return a < b ? { low: a, high: b } : { low: b, high: a }
}

export function ledgerDescription(
  kind: LedgerKind,
  spotId: string | null,
  rewardTitle?: string | null,
): string {
  switch (kind) {
    case 'park_earn':
      return 'Doğrulanmış varış — park (1 jeton)'
    case 'share_earn':
      return 'Doğrulanmış varış — paylaşım (2 jeton)'
    case 'reward_spend':
      return rewardTitle ? `Ödül harcaması — ${rewardTitle}` : 'Ödül harcaması'
    case 'reversal':
      return rewardTitle ? `İade — ${rewardTitle}` : 'Kupon iadesi'
    default:
      return spotId ? `Hareket (ilan: ${spotId.slice(0, 8)}…)` : 'Hareket'
  }
}

export function ledgerKindLabel(kind: LedgerKind): string {
  switch (kind) {
    case 'park_earn':
      return 'Park kazancı'
    case 'share_earn':
      return 'Paylaşım kazancı'
    case 'reward_spend':
      return 'Harcama'
    case 'reversal':
      return 'İade'
    default:
      return kind
  }
}