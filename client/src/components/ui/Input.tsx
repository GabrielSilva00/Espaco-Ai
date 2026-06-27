import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, leftIcon, className, id, ...rest },
  ref,
) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-content">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-muted">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={!!error}
          className={cn(
            'h-11 w-full rounded-input border bg-white px-3 text-base text-content placeholder:text-content-muted/70 transition-colors',
            'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15',
            leftIcon && 'pl-10',
            error ? 'border-error' : 'border-line',
            className,
          )}
          {...rest}
        />
      </div>
      {error ? (
        <span className="text-xs text-error">{error}</span>
      ) : hint ? (
        <span className="text-xs text-content-muted">{hint}</span>
      ) : null}
    </div>
  )
})
