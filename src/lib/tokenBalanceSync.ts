const listeners = new Set<() => void>()

export function notifyTokenBalanceChanged(): void {
  for (const listener of listeners) listener()
}

export function subscribeTokenBalance(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
