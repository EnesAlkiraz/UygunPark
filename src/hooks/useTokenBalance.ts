import { useEffect, useState } from 'react'
import { fetchTokenBalance } from '@/features/rewards/rewardService'
import { subscribeTokenBalance } from '@/lib/tokenBalanceSync'

type BalanceState = {
  userId: string
  balance: number | null
}

export function useTokenBalance(userId: string | undefined): {
  balance: number | null
  loading: boolean
} {
  const [snapshot, setSnapshot] = useState<BalanceState | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => subscribeTokenBalance(() => setTick((value) => value + 1)), [])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void fetchTokenBalance(userId)
      .then((value) => {
        if (!cancelled) setSnapshot({ userId, balance: value })
      })
      .catch(() => {
        if (!cancelled) setSnapshot({ userId, balance: null })
      })
    return () => {
      cancelled = true
    }
  }, [userId, tick])

  if (!userId) {
    return { balance: null, loading: false }
  }

  const fresh = snapshot?.userId === userId
  return {
    balance: fresh ? snapshot.balance : null,
    loading: !fresh,
  }
}
