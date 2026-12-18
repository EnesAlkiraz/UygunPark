import { useEffect, useState } from 'react'
import { dismissNotice, fetchUserNotices, type UserNotice } from '@/features/admin/noticeService'
import { useAuth } from '@/hooks/useAuth'

export function NoticeBanner() {
  const { session } = useAuth()
  const userId = session?.user.id ?? ''
  const [notices, setNotices] = useState<UserNotice[]>([])

  useEffect(() => {
    if (!userId) return
    void fetchUserNotices(userId)
      .then(setNotices)
      .catch(() => setNotices([]))
  }, [userId])

  if (!userId || !notices.length) return null

  const top = notices[0]

  return (
    <div
      className={`border-b px-4 py-3 text-sm ${
        top.severity === 'warn' ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-sky-200 bg-sky-50 text-sky-950'
      }`}
      role="status"
    >
      <div className="flex items-start justify-between gap-3">
        <p>{top.message}</p>
        <button
          className="min-h-11 shrink-0 underline"
          type="button"
          onClick={() => {
            void dismissNotice(userId, top.id).then(() => setNotices((rows) => rows.filter((row) => row.id !== top.id)))
          }}
        >
          Kapat
        </button>
      </div>
    </div>
  )
}