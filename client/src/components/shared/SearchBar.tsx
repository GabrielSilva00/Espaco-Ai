import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui'
import { EVENT_TYPE_LABELS } from '@/utils/constants'
import type { EventType } from '@/types'
import { cn } from '@/utils/cn'

interface SearchBarProps {
  /** "hero" flutua sobre o vídeo; "page" é usada no topo da busca. */
  variant?: 'hero' | 'page'
  initial?: { eventType?: string; date?: string; guests?: string }
}

const eventOptions = Object.entries(EVENT_TYPE_LABELS) as [EventType, string][]

export function SearchBar({ variant = 'hero', initial }: SearchBarProps) {
  const navigate = useNavigate()
  const [eventType, setEventType] = useState(initial?.eventType ?? '')
  const [date, setDate] = useState(initial?.date ?? '')
  const [guests, setGuests] = useState(initial?.guests ?? '')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (eventType) params.set('tipo', eventType)
    if (date) params.set('data', date)
    if (guests) params.set('convidados', guests)
    navigate(`/buscar?${params.toString()}`)
  }

  const isHero = variant === 'hero'

  return (
    <form
      onSubmit={submit}
      className={cn(
        'grid w-full gap-2.5 rounded-modal p-2.5 sm:grid-cols-[1.3fr_1fr_0.8fr_auto] sm:items-end sm:gap-3 sm:p-3',
        isHero ? 'bg-white/95 shadow-modal backdrop-blur' : 'border border-line bg-white',
      )}
    >
      <Field label="Tipo de evento">
        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          className="h-10 w-full rounded-input border border-line bg-white px-3 text-sm text-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 sm:h-11 sm:text-base"
        >
          <option value="">Qualquer evento</option>
          {eventOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Data">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-10 w-full rounded-input border border-line bg-white px-3 text-sm text-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 sm:h-11 sm:text-base"
        />
      </Field>
      <Field label="Convidados">
        <input
          type="number"
          min={1}
          placeholder="Nº"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          className="h-10 w-full rounded-input border border-line bg-white px-3 text-sm text-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 sm:h-11 sm:text-base"
        />
      </Field>
      <Button type="submit" size="lg" className="sm:w-12 sm:px-0">
        <Search className="h-5 w-5" />
        <span className="sm:hidden">Buscar</span>
      </Button>
    </form>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-content-muted">{label}</span>
      {children}
    </label>
  )
}
