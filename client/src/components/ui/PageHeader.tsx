import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/utils/cn'

interface PageHeaderProps {
  title: React.ReactNode
  description?: React.ReactNode
  /** Rótulo pequeno acima do título (ex.: "Painel do anfitrião"). */
  eyebrow?: React.ReactNode
  /** Ações à direita (botões). No mobile quebram para baixo do título. */
  actions?: React.ReactNode
  /** Link "voltar" acima do título. */
  back?: { to: string; label: string }
  className?: string
}

/** Cabeçalho único de página: mesmo tamanho de título, espaçamento e posição de ações em todo o app. */
export function PageHeader({ title, description, eyebrow, actions, back, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {back && (
          <Link
            to={back.to}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-content-muted transition-colors duration-fast hover:text-content"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {back.label}
          </Link>
        )}
        {eyebrow && <p className="mb-1 text-sm font-semibold text-accent">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-base text-content-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
