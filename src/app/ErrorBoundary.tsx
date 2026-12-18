import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uygulama hatası', error.name, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-3 px-6">
          <h1 className="text-2xl font-semibold text-danger">Bir şeyler ters gitti</h1>
          <p className="text-muted">Sayfayı yenileyip yeniden deneyin.</p>
          <button
            className="w-fit rounded-md bg-accent px-4 py-2 text-surface"
            type="button"
            onClick={() => this.setState({ hasError: false })}
          >
            Yeniden dene
          </button>
        </main>
      )
    }

    return this.props.children
  }
}
