import { forwardRef } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  fullWidth?: boolean
}

const variants: Record<Variant, string> = {
  // Cores sólidas — sem gradiente, sem sombra pesada
  primary:
    'bg-primary text-white hover:bg-primary-light disabled:bg-disabled-bg disabled:text-disabled-fg',
  secondary:
    'border border-primary text-primary hover:bg-primary hover:text-white disabled:border-disabled-fg disabled:text-disabled-fg',
  accent:
    'bg-accent text-primary hover:bg-accent-hover disabled:bg-disabled-bg disabled:text-disabled-fg',
  ghost: 'text-content hover:bg-surface-alt',
  danger: 'bg-error text-white hover:bg-error/90',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, fullWidth, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-input font-medium transition-colors duration-150 ease-soft focus-visible:outline-offset-2 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
})
