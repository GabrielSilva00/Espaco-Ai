import { cn } from '@/utils/cn'

interface FullPageSpinnerProps {
  /** Sobrescreve o container (ex.: `flex-1 py-32` para fallback de rota). */
  className?: string
  /** Texto anunciado por leitores de tela (visualmente oculto). */
  label?: string
}

/**
 * Spinner de carregamento com semântica acessível (WCAG 4.1.3): `role="status"`
 * + texto `sr-only`, para leitores de tela não ficarem em silêncio no loading.
 */
export function FullPageSpinner({ className, label = 'Carregando…' }: FullPageSpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex min-h-screen items-center justify-center', className)}
    >
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-primary"
        aria-hidden
      />
      <span className="sr-only">{label}</span>
    </div>
  )
}
