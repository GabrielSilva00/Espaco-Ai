import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

interface StepperProps {
  steps: string[]
  /** Índice (0-based) da etapa atual. */
  current: number
  className?: string
}

/** Indicador de etapas (ex.: Revisão → Pagamento → Confirmação). Mostra onde o usuário está e quanto falta. */
export function Stepper({ steps, current, className }: StepperProps) {
  return (
    <ol className={cn('flex items-center gap-2', className)} aria-label="Etapas">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex min-w-0 items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={cn(
                'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold',
                done && 'bg-success text-white',
                active && 'bg-content text-white',
                !done && !active && 'bg-surface-alt text-content-muted',
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
            </span>
            <span
              className={cn(
                'truncate text-sm font-semibold',
                active ? 'text-content' : 'text-content-muted',
                !active && 'hidden sm:inline',
              )}
            >
              {label}
              {done && <span className="sr-only"> (concluída)</span>}
            </span>
            {i < steps.length - 1 && <span className="mx-1 h-px w-6 flex-shrink-0 bg-line sm:w-10" aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}
