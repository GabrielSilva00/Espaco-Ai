import { useState } from 'react'
import { Info } from 'lucide-react'

export function LabelWithInfo({
  label,
  htmlFor,
  info,
}: {
  label: string
  htmlFor: string
  info: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative mb-1.5 flex items-center gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-content">
        {label}
      </label>
      <button
        type="button"
        aria-label={`Sobre ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-5 w-5 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-surface-alt hover:text-primary"
      >
        <Info className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-card border border-line bg-white p-3 text-xs leading-relaxed text-content-muted shadow-lift">
            {info}
          </div>
        </>
      )}
    </div>
  )
}
