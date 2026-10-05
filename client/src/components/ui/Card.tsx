import { cn } from '@/utils/cn'

interface CardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** Título da seção do card (h2 por padrão). */
  title?: React.ReactNode
  description?: React.ReactNode
  /** Ações à direita do título (ex.: botão "Editar"). */
  actions?: React.ReactNode
  as?: 'section' | 'div' | 'article' | 'aside'
  /** Sem padding interno (ex.: tabelas/listas que vão de borda a borda). */
  flush?: boolean
  headingLevel?: 'h2' | 'h3'
}

/** Superfície padrão: fundo branco, borda fina, raio de card. Sem sombra (sombra é só hover/modal). */
export function Card({
  title,
  description,
  actions,
  as: Tag = 'section',
  flush,
  headingLevel: H = 'h2',
  className,
  children,
  ...rest
}: CardProps) {
  const hasHeader = title || actions
  return (
    <Tag className={cn('rounded-card border border-line bg-white', !flush && 'p-5 sm:p-6', className)} {...rest}>
      {hasHeader && (
        <div className={cn('mb-4 flex items-start justify-between gap-4', flush && 'px-5 pt-5 sm:px-6 sm:pt-6')}>
          <div className="min-w-0">
            {title && <H className="text-lg font-semibold">{title}</H>}
            {description && <p className="mt-1 text-sm text-content-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  )
}
