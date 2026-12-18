import { ErrorBoundary } from '@/app/ErrorBoundary'
import { AppRouter } from '@/app/router'

export function App() {
  return (
    <ErrorBoundary>
      <AppRouter />
    </ErrorBoundary>
  )
}
