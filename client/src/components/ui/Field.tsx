/** Mensagem de erro/ajuda ligada ao controle via aria-describedby. */
export function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error)
    return (
      <span id={id} role="alert" className="text-sm font-medium text-error">
        {error}
      </span>
    )
  if (hint)
    return (
      <span id={id} className="text-sm text-content-muted">
        {hint}
      </span>
    )
  return null
}

/** Classes base dos controles de formulário (input/select/textarea). */
export const fieldClasses = (error?: string) =>
  [
    'w-full rounded-input border-[1.5px] bg-white text-base text-content transition-[border-color,box-shadow] duration-fast ease-soft',
    'hover:border-content-muted focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15',
    'disabled:bg-surface-alt disabled:text-disabled-fg',
    error ? 'border-error focus:border-error focus:ring-error/15' : 'border-line-strong',
  ].join(' ')
