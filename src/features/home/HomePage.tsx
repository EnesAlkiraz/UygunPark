import { Link } from 'react-router-dom'
import { OfflineShellFallback } from '@/components/OfflineShellFallback'
import { buttonClass, cardClass, secondaryButtonClass } from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'

export function HomePage() {
  const { session } = useAuth()
  const online = useOnline()

  if (!online) {
    return <OfflineShellFallback />
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-lg flex-col justify-center gap-6 px-6 py-8">
      <div className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent-dark">UygunPark</p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Boşalan park yerini paylaş, jeton kazan.</h1>
        <p className="text-muted">
          Haritada yakındaki yerleri gör, ayrılan konuma yönel ve toplulukla adil paylaşım yap.
        </p>
      </div>
      <div className={`${cardClass} space-y-2 border-mint bg-gradient-to-br from-mint/80 to-surface`}>
        <p className="text-sm font-medium text-ink">Nasıl çalışır?</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Ayrıldığın park yerini fotoğrafla ve paylaş.</li>
          <li>Yakındaki sürücüler haritada görür.</li>
          <li>Varış doğrulandığında jetonlar hesabına yazılır.</li>
        </ol>
      </div>
      {session ? (
        <div className="flex flex-col gap-3">
          <Link className={buttonClass} to="/harita">
            Haritayı aç
          </Link>
          <Link className={secondaryButtonClass} to="/paylas">
            Park yerini paylaş
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Link className={buttonClass} to="/kayit">
            Hemen başla
          </Link>
          <Link className={secondaryButtonClass} to="/giris">
            Giriş yap
          </Link>
        </div>
      )}
    </div>
  )
}