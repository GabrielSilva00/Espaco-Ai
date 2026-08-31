import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

interface LogoProps {
  /** Renderiza o logo em branco (para fundos escuros como hero/footer). */
  light?: boolean
  /** Controla aparência: 'light' = branco, 'default' = normal */
  variant?: 'default' | 'light'
  className?: string
}

/** Logotipo da marca (arco + "GFespaço"). Em `light`, vira silhueta branca. */
export function Logo({ light, variant, className }: LogoProps) {
  const isLight = light || variant === 'light'
  return (
    <Link to="/" className={cn('inline-flex items-center', className)} aria-label="GFespaço, página inicial">
      <img
        src="/logo.png"
        alt="GFespaço"
        className={cn('h-8 w-auto transition-all duration-300', isLight && '[filter:brightness(0)_invert(1)]')}
      />
    </Link>
  )
}
