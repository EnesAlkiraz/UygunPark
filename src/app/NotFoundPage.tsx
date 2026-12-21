import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-3 px-6">
      <h1 className="text-2xl font-semibold">Sayfa bulunamadı</h1>
      <Link className="w-fit font-medium text-accent-dark underline" to="/">
        Ana sayfaya dön
      </Link>
    </main>
  )
}
