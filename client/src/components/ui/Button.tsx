import { forwardRef } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'dark' | 'soft'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  // Cores sólidas — sem gradiente, sem sombra. Disabled com cor sólida (não opacidade).
  // primary = ação principal (caramelo). `accent` é alias mantido por compatibilidade.
  primary: 'bg-accent text-white hover:bg-accent-hover',
  accent: 'bg-accent text-white hover:bg-accent-hover',
  // Marrom da marca — ações fortes em contexto escuro/painel.
  dark: 'bg-primary text-white hover:bg-primary-light',
  secondary: 'border-[1.5px] border-content bg-transparent text-content hover:bg-content/5',
  soft: 'bg-surface-alt text-content hover:bg-line',
  ghost: 'text-content hover:bg-surface-alt',
  danger: 'bg-error text-white hover:bg-error/90',
}

const disabledStyles =
  'disabled:border-transparent disabled:bg-disabled-bg disabled:text-disabled-fg aria-disabled:pointer-events-none aria-disabled:bg-disabled-bg aria-disabled:text-disabled-fg'

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
}

interface StyleProps {
  variant?: Variant
  size?: Size
  fullWidth?: boolean
}

/** Classes do botão — use para estilizar `<a>`/`<Link>` sem aninhar `<button>`. */
export function buttonClasses({ variant = 'primary', size = 'md', fullWidth }: StyleProps = {}) {
  return cn(
    'pressable inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold',
    'transition-[color,background-color,border-color,transform] duration-fast ease-soft focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:active:scale-100',
    variants[variant],
    disabledStyles,
    sizes[size],
    fullWidth && 'w-full',
  )
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, StyleProps {
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, loading, fullWidth, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size, fullWidth }), className)}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
})

interface LinkButtonProps extends LinkProps, StyleProps {}

/** Link de navegação com aparência de botão (evita `<Link><Button/></Link>`, inválido em HTML). */
export const LinkButton = forwardRef<HTMLAnchorElement, LinkButtonProps>(function LinkButton(
  { variant, size, fullWidth, className, ...rest },
  ref,
) {
  return <Link ref={ref} className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...rest} />
})
