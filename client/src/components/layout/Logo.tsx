import { Link } from 'react-router-dom'
import { BrandMark } from '@/components/brand/BrandMark'
import { cn } from '@/utils/cn'

interface LogoProps {
  /** Renderiza o logo em branco (para fundos escuros como hero/footer). */
  light?: boolean
  /** Controla aparência: 'light' = branco, 'default' = normal */
  variant?: 'default' | 'light'
  /** Mostra o subtítulo "espaços para eventos" (desktop/rodapé). */
  tagline?: boolean
  /** Só o símbolo (ex.: sidebar recolhida). */
  markOnly?: boolean
  /** Em vez de levar à Home, a logo vira um botão (ex.: abrir/fechar o menu do painel). */
  onClick?: () => void
  /** Rótulo acessível do botão (quando `onClick`). */
  buttonLabel?: string
  /** Estado aria-expanded do botão (quando `onClick` controla um menu). */
  expanded?: boolean
  className?: string
}

/** Logotipo da marca: símbolo (arco + luz) + "GFespaço" em Bricolage Grotesque. */
export function Logo({ light, variant, tagline, markOnly, onClick, buttonLabel, expanded, className }: LogoProps) {
  const isLight = light || variant === 'light'
  const content = (
    <>
      <BrandMark tone={isLight ? 'light' : 'default'} className={markOnly ? 'h-9 w-9' : 'h-8 w-8'} />
      {!markOnly && (
        <span className="flex flex-col text-left leading-none">
          <span
            className={cn(
              'font-display text-[1.4rem] font-extrabold tracking-[-0.03em]',
              isLight ? 'text-white' : 'text-primary',
            )}
          >
            GFespaço
          </span>
          {tagline && (
            <span
              className={cn(
                'mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.16em]',
                isLight ? 'text-[#E2B486]' : 'text-accent',
              )}
            >
              espaços para eventos
            </span>
          )}
        </span>
      )}
    </>
  )
  const base = cn('inline-flex items-center gap-2 rounded-input', className)

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={buttonLabel}
        aria-expanded={expanded}
        title={buttonLabel}
        className={cn(base, 'pressable -m-1.5 p-1.5 transition-colors duration-fast hover:bg-surface-alt')}
      >
        {content}
      </button>
    )
  }
  return (
    <Link to="/" className={base} aria-label="GFespaço, página inicial">
      {content}
    </Link>
  )
}
