import { RefreshCw, WifiOff } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from './Button'

interface ErrorStateProps {
  /** Callback de nova tentativa (ex.: `reload` do useAsync). */
  onRetry?: () => void
  title?: string
  description?: string
  className?: string
}

/**
 * Estado de falha ao carregar dados. Use sempre que `useAsync` devolver `error`,
 * para o usuário não confundir falha de rede com "nada encontrado".
 */
export function ErrorState({
  onRetry,
  title = 'Não foi possível carregar',
  description = 'Verifique sua conexão e tente novamente.',
  className,
}: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-error-soft text-error">
        <WifiOff className="h-6 w-6" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl">{title}</h2>
      <p className="mt-1 max-w-sm text-content-muted">{description}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Tentar novamente
        </Button>
      )}
    </div>
  )
}
