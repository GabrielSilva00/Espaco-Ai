import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, className, id, ...rest },
  ref,
) {
  const autoId = useId()
  const taId = id ?? autoId
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={taId} className="text-sm font-medium text-content">
          {label}
        </label>
      )}
      <textarea
        id={taId}
        ref={ref}
        className={cn(
          'min-h-[96px] w-full rounded-input border bg-white px-3 py-2.5 text-base text-content placeholder:text-content-muted/70 transition-colors',
          'focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15',
          error ? 'border-error' : 'border-line',
          className,
        )}
        {...rest}
      />
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  )
})
