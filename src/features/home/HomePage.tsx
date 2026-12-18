import { usePublicEnv } from '@/hooks/usePublicEnv'

export function HomePage() {
  const env = usePublicEnv()

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-6">
      <p className="text-sm font-medium text-accent">UygunPark</p>
      <h1 className="text-3xl font-semibold">Yerel demo</h1>
      <p className="text-muted">
        {env.configured
          ? 'Supabase istemcisi hazır.'
          : 'Supabase henüz yapılandırılmadı. Kökteki .env.example değişkenlerini doldurun; gizli anahtar kullanmayın.'}
      </p>
    </main>
  )
}
