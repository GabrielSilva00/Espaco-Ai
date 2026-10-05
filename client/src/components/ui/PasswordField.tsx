import { forwardRef, useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/utils/cn'
import { FieldMessage, fieldClasses } from './Field'

interface PasswordFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string
  error?: string
  hint?: string
}

/**
 * Campo de senha com botão mostrar/ocultar (reduz erros de digitação). Espelha o
 * layout do `Input`, mas com toggle acessível (`aria-label`/`aria-pressed`).
 */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  function PasswordField({ label, error, hint, className, id, ...rest }, ref) {
    const autoId = useId()
    const inputId = id ?? autoId
    const msgId = `${inputId}-msg`
    const [show, setShow] = useState(false)
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-semibold text-content">
            {label}
          </label>
        )}
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            type={show ? 'text' : 'password'}
            aria-invalid={!!error || undefined}
            aria-describedby={error || hint ? msgId : undefined}
            className={cn('h-12 px-3.5 pr-12', fieldClasses(error), className)}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={show}
            className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-content-muted transition-colors duration-fast hover:bg-surface-alt hover:text-content"
          >
            {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        <FieldMessage id={msgId} error={error} hint={hint} />
      </div>
    )
  },
)
