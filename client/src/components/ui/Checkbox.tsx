import { forwardRef, useId } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, className, id, checked, ...rest },
  ref,
) {
  const autoId = useId()
  const cbId = id ?? autoId
  return (
    <label htmlFor={cbId} className={cn('flex cursor-pointer items-start gap-2.5 text-sm', className)}>
      <span className="relative mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center">
        <input
          id={cbId}
          ref={ref}
          type="checkbox"
          checked={checked}
          className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border-[1.5px] border-line-strong bg-white transition-colors duration-fast checked:border-accent checked:bg-accent focus-visible:outline-offset-2"
          {...rest}
        />
        <Check
          className="pointer-events-none absolute h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100"
          aria-hidden
        />
      </span>
      {label && <span className="leading-snug text-content">{label}</span>}
    </label>
  )
})
