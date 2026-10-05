import { cn } from '@/utils/cn'

interface SummaryRowProps {
  label: React.ReactNode
  value: React.ReactNode
  /** Linha de total: negrito, maior e com divisória acima. */
  strong?: boolean
  /** Valor de desconto/crédito em verde. */
  positive?: boolean
  /** Linha secundária (texto menor e esmaecido). */
  muted?: boolean
  className?: string
}

/** Linha "rótulo …… valor" usada em resumos de preço, recibos e detalhes. */
export function SummaryRow({ label, value, strong, positive, muted, className }: SummaryRowProps) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-4',
        strong ? 'mt-1 border-t border-line pt-3 text-md font-bold' : muted ? 'text-sm' : 'text-base',
        className,
      )}
    >
      <span className={cn(!strong && 'text-content-muted')}>{label}</span>
      <span className={cn('text-right tabular-nums', positive && 'font-semibold text-success', muted && 'text-content-muted')}>
        {value}
      </span>
    </div>
  )
}
