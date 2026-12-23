import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Search } from 'lucide-react'
import { Button } from '@/components/ui'
import { filtersToParams } from '@/utils/searchParams'
import { DateInput } from '@/components/shared/SearchFields'
import { cn } from '@/utils/cn'

interface SearchBarProps {
  className?: string
}

/**
 * Busca principal da Home: um campo livre (cidade, nome do espaço…) e a data. Ao
 * enviar, abre /buscar com os filtros na URL (lá eles viram filtros editáveis ao vivo).
 */
export function SearchBar({ className }: SearchBarProps) {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const [date, setDate] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    // Busca livre: nome do espaço, cidade ou descrição (filtro `q` da página de busca)
    const params = filtersToParams({ query: term.trim() || undefined, date: date || undefined })
    navigate(`/buscar${params.size ? `?${params}` : ''}`)
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className={cn(
        'grid gap-1.5 rounded-2xl border border-line bg-white p-2 sm:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_auto]',
        className,
      )}
    >
      <Field icon={Search} label="Buscar">
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Cidade, nome do espaço…"
          aria-label="Buscar por cidade ou nome do espaço"
          className="w-full bg-transparent text-base font-medium text-content placeholder:font-normal focus:outline-none"
        />
      </Field>
      <Field icon={CalendarDays} label="Data do evento">
        <DateInput
          value={date}
          onChange={setDate}
          placeholder="Escolha a data"
          min={new Date().toISOString().slice(0, 10)}
          ariaLabel="Data do evento"
        />
      </Field>
      <Button type="submit" className="px-4 sm:self-center">
        <Search className="h-4 w-4" aria-hidden />
        Buscar espaços
      </Button>
    </form>
  )
}

function Field({
  icon: Icon,
  label,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <label
      className={cn(
        'flex min-w-0 cursor-text flex-col rounded-input bg-surface-alt/70 px-3 py-1.5 transition-shadow duration-fast focus-within:bg-white focus-within:ring-2 focus-within:ring-accent',
        className,
      )}
    >
      <span className="flex items-center gap-1.5 text-xs font-semibold text-content-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </span>
      {children}
    </label>
  )
}
