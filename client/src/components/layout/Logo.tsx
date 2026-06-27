import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

interface LogoProps {
  /** Usa cor clara (para fundos escuros como hero/footer). */
  light?: boolean
  className?: string
}

/** Logo tipográfico: "espaço" em serif + "ai" em destaque. Sem ícone. */
export function Logo({ light, className }: LogoProps) {
  return (
    <Link
      to="/"
      className={cn('font-display text-2xl leading-none tracking-tight', className)}
      aria-label="EspaçoAI — página inicial"
    >
      <span className={light ? 'text-white' : 'text-primary'}>espaço</span>
      <span className="font-sans text-xl font-semibold text-accent">ai</span>
    </Link>
  )
}
