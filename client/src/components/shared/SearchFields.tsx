import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Segmento de uma barra de busca: ícone em círculo, rótulo e o campo, com botão
 * de limpar quando preenchido. Usado na página de busca (e no que mais precisar).
 */
export function SearchSegment({
  icon: Icon,
  label,
  onClear,
  className,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  /** Mostra o "x" de limpar quando definido. */
  onClear?: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'group relative flex min-w-0 items-center gap-3 rounded-input px-3 py-2.5 transition-colors duration-fast hover:bg-surface-alt/70 focus-within:bg-surface-alt',
        className,
      )}
    >
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <label className="flex min-w-0 flex-1 cursor-text flex-col">
        <span className="text-xs font-semibold text-content">{label}</span>
        {children}
      </label>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label={`Limpar ${label.toLowerCase()}`}
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-content-muted transition-colors duration-fast hover:bg-line hover:text-content"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  )
}

/** Classe do texto digitável dentro de um segmento. */
export const segmentInputClass =
  'w-full truncate bg-transparent text-base text-content placeholder:text-content-muted focus:outline-none'

/**
 * Campo de data que mostra um texto amigável quando vazio (em vez de "dd/mm/aaaa")
 * e abre o calendário nativo ao tocar em qualquer parte dele.
 */
export function DateInput({
  value,
  onChange,
  placeholder = 'Qualquer data',
  min,
  className,
  ariaLabel,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  min?: string
  className?: string
  ariaLabel?: string
}) {
  const shown = value
    ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
        .format(new Date(`${value}T12:00:00`))
        .replace('.', '')
    : placeholder
  return (
    <span className={cn('relative block', className)}>
      <span className={cn('block truncate text-base', value ? 'text-content' : 'text-content-muted')} aria-hidden>
        {shown}
      </span>
      <input
        type="date"
        value={value}
        min={min}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.()
          } catch {
            /* navegadores sem showPicker abrem pelo próprio campo */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </span>
  )
}
