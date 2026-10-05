import { forwardRef, useId } from 'react'
import { cn } from '@/utils/cn'
import { FieldMessage, fieldClasses } from './Field'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, hint, className, id, ...rest },
  ref,
) {
  const autoId = useId()
  const taId = id ?? autoId
  const msgId = `${taId}-msg`
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={taId} className="text-sm font-semibold text-content">
          {label}
        </label>
      )}
      <textarea
        id={taId}
        ref={ref}
        aria-invalid={!!error || undefined}
        aria-describedby={error || hint ? msgId : undefined}
        className={cn('min-h-[112px] px-3.5 py-3', fieldClasses(error), className)}
        {...rest}
      />
      <FieldMessage id={msgId} error={error} hint={hint} />
    </div>
  )
})
