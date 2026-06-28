import { useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isBefore,
  isSameDay,
  parseISO,
  startOfMonth,
  startOfToday,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'

export type DayState = 'available' | 'blocked' | 'confirmed' | 'pending'

interface CalendarProps {
  selected?: string | null
  /** Mapa ISO(yyyy-MM-dd) -> estado, para sobrescrever a cor do dia. */
  dayStates?: Record<string, DayState>
  onSelect?: (iso: string) => void
  /** Permite selecionar dias marcados como blocked/confirmed (modo anfitrião). */
  selectableStates?: DayState[]
}

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export function Calendar({
  selected,
  dayStates = {},
  onSelect,
  selectableStates = ['available'],
}: CalendarProps) {
  const [cursor, setCursor] = useState(() => startOfMonth(selected ? parseISO(selected) : new Date()))
  const today = startOfToday()

  const days = useMemo(() => {
    const start = startOfMonth(cursor)
    const end = endOfMonth(cursor)
    const all = eachDayOfInterval({ start, end })
    const leadingBlanks = start.getDay()
    return { all, leadingBlanks }
  }, [cursor])

  return (
    <div className="rounded-card border border-line bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setCursor((c) => addMonths(c, -1))}
          className="rounded-input p-1.5 text-content-muted hover:bg-surface-alt"
          aria-label="Mês anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="font-display text-lg capitalize">
          {format(cursor, "MMMM 'de' yyyy", { locale: ptBR })}
        </span>
        <button
          type="button"
          onClick={() => setCursor((c) => addMonths(c, 1))}
          className="rounded-input p-1.5 text-content-muted hover:bg-surface-alt"
          aria-label="Próximo mês"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-content-muted">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: days.leadingBlanks }).map((_, i) => (
          <span key={`b-${i}`} />
        ))}
        {days.all.map((day) => {
          const iso = format(day, 'yyyy-MM-dd')
          const isPast = isBefore(day, today)
          const state: DayState = dayStates[iso] ?? 'available'
          const isSelected = selected ? isSameDay(day, parseISO(selected)) : false
          const canSelect = !isPast && selectableStates.includes(state)

          return (
            <button
              key={iso}
              type="button"
              disabled={!canSelect}
              onClick={() => canSelect && onSelect?.(iso)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-input text-sm transition-colors',
                isPast && 'cursor-not-allowed text-content-muted/40',
                !isPast && state === 'available' && 'text-content hover:bg-surface-alt',
                state === 'blocked' && 'bg-error/10 text-error',
                state === 'confirmed' && 'bg-success/15 text-success',
                state === 'pending' && 'bg-accent/15 text-accent-hover',
                isSelected && 'bg-primary text-white hover:bg-primary',
              )}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}
