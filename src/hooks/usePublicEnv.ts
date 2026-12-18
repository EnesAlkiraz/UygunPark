import { useMemo } from 'react'
import { readPublicEnv, type PublicEnv } from '@/lib/env'

export function usePublicEnv(): PublicEnv {
  return useMemo(() => readPublicEnv(), [])
}
