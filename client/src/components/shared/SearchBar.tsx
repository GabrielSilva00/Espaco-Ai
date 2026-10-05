import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, MapPin, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui'
import { filtersToParams } from '@/utils/searchParams'
import { cn } from '@/utils/cn'

interface SearchBarProps {
  className?: string
}

/**
 * Busca principal da Home: onde, quando e quantos. Ao enviar, abre /buscar com os
 * filtros na URL (lá eles viram filtros editáveis ao vivo).
 */
export function SearchBar({ className }: SearchBarProps) {
  const navigate = useNavigate()
  const [city, setCity] = useState('')
  const [date, setDate] = useState('')
  const [guests, setGuests] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = filtersToParams({
      city: city.trim() || undefined,
      date: date || undefined,
      minCapacity: Number(guests) > 0 ? Number(guests) : undefined,
    })
    navigate(`/buscar${params.size ? `?${params}` : ''}`)
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className={cn('flex flex-col gap-2 rounded-[20px] border border-line bg-white p-2 sm:p-3', className)}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field icon={MapPin} label="Cidade" className="col-span-2 sm:col-span-1">
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Ex.: São Paulo"
            autoComplete="address-level2"
            className="w-full bg-transparent text-base font-medium text-content placeholder:font-normal focus:outline-none"
          />
        </Field>
        <Field icon={CalendarDays} label="Data do evento">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            min={new Date().toISOString().slice(0, 10)}
            className="w-full bg-transparent text-base font-medium text-content focus:outline-none"
          />
        </Field>
        <Field icon={Users} label="Convidados">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            placeholder="Quantas pessoas?"
            className="w-full bg-transparent text-base font-medium text-content placeholder:font-normal focus:outline-none"
          />
        </Field>
      </div>
      <Button type="submit" size="lg" fullWidth>
        <Search className="h-5 w-5" aria-hidden />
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
        'flex min-w-0 cursor-text flex-col gap-0.5 rounded-input bg-surface-alt/70 px-4 py-2.5 transition-shadow duration-fast focus-within:bg-white focus-within:ring-2 focus-within:ring-accent',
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
