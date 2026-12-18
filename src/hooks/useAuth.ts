import { useContext } from 'react'
import { AuthContext } from '@/features/auth/authContext'

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth AuthProvider içinde kullanılmalı.')
  }
  return value
}
