import { forwardRef, useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/utils/cn'

interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string
  error?: string
}

/**
 * Campo de senha com botão mostrar/ocultar (reduz erros de digitação). Espelha o
 * layout do `Input`, mas com toggle acessível (`aria-label`/`aria-pressed`).
 */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField({ label, error, className, id, ...rest }, ref) {
    const autoId = useId()
    const inputId = id ?? autoId
    const [show, setShow] = useState(false)
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-content">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            type={show ? 'text' : 'password'}
            aria-invalid={!!error}
            className={cn(
              'h-11 w-full rounded-input border bg-white px-3 pr-11 text-base text-content transition-colors',
              'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary',
              error ? 'border-error' : 'border-line-strong',
              className,
            )}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={show}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-input text-content-muted hover:bg-surface-alt"
          >
            {show ? (
              <EyeOff className="h-4 w-4" aria-hidden />
            ) : (
              <Eye className="h-4 w-4" aria-hidden />
            )}
          </button>
        </div>
        {error && <span className="text-xs text-error">{error}</span>}
      </div>
    )
  },
)
