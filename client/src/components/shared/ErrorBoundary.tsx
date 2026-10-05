import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { buttonClasses } from '@/components/ui/Button'

interface Props {
  children: ReactNode
  /** Quando muda (ex.: pathname), limpa o erro — navegar para outra rota recupera a tela. */
  resetKey?: string
}

interface State {
  error: Error | null
}

/**
 * Captura erros de renderização para não deixar a tela em branco.
 * O App passa `resetKey={pathname}`: trocar de rota limpa o erro sem remontar a árvore.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-error-soft text-error">
          <AlertTriangle className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-semibold">Algo deu errado nesta página</h1>
        <p className="mt-2 max-w-md text-content-muted">
          Tente recarregar. Se o problema continuar, volte para o início e tente de novo.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className={buttonClasses()} onClick={() => window.location.reload()}>
            Recarregar página
          </button>
          <a href="/" className={buttonClasses({ variant: 'secondary' })}>
            Ir para o início
          </a>
        </div>
      </div>
    )
  }
}
