import { DEMO_ADMIN_EMAIL, DEMO_ADMIN_ID } from '@/features/admin/constants'

export function demoIsAdminUser(email: string | null | undefined, userId?: string): boolean {
  if (userId === DEMO_ADMIN_ID) return true
  return email?.toLowerCase() === DEMO_ADMIN_EMAIL
}