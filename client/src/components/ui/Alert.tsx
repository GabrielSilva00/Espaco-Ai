import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { cn } from '@/utils/cn'

type Tone = 'info' | 'success' | 'warning' | 'error'

interface AlertProps {
  tone?: Tone
  title?: React.ReactNode
  children?: React.ReactNode
  /** Ação à direita (ex.: botão "Tentar novamente"). */
  action?: React.ReactNode
  className?: string
}

const styles: Record<Tone, { box: string; icon: typeof Info }> = {
  info: { box: 'bg-accent-soft text-accent-strong', icon: Info },
  success: { box: 'bg-success-soft text-success', icon: CheckCircle2 },
  warning: { box: 'bg-warning-soft text-warning', icon: AlertTriangle },
  error: { box: 'bg-error-soft text-error', icon: XCircle },
}

/** Aviso em bloco. Erros são anunciados a leitores de tela (role="alert"). */
export function Alert({ tone = 'info', title, children, action, className }: AlertProps) {
  const { box, icon: Icon } = styles[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-input p-4 text-sm', box, className)}
    >
      <Icon className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('text-content', title && 'mt-0.5')}>{children}</div>}
      </div>
      {action && <div className="flex-shrink-0 self-center">{action}</div>}
    </div>
  )
}
