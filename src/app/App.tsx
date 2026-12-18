import { ErrorBoundary } from '@/app/ErrorBoundary'
import { AppRouter } from '@/app/router'
import { AuthProvider } from '@/features/auth/AuthProvider'

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  )
}
