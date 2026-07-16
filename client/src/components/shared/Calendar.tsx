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
  /** Ativa a seleção de intervalo (dois cliques: início e fim). */
  mode?: 'single' | 'range'
  rangeStart?: string | null
  rangeEnd?: string | null
  onSelectRange?: (start: string, end: string | null) => void
  /** Máximo de dias selecionáveis num intervalo (modo range). */
  maxDays?: number | null
}

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export function Calendar({
  selected,
  dayStates = {},
  onSelect,
  selectableStates = ['available'],
  mode = 'single',
  rangeStart,
  rangeEnd,
  onSelectRange,
  maxDays,
}: CalendarProps) {
  const [cursor, setCursor] = useState(() => startOfMonth(selected ?? rangeStart ? parseISO((selected ?? rangeStart)!) : new Date()))
  const today = startOfToday()

  const isSelectable = (iso: string, past: boolean) =>
    !past && selectableStates.includes(dayStates[iso] ?? 'available')

  /** Todos os dias entre a e b (exclusivo das pontas) são selecionáveis? */
  const rangeIsClear = (a: string, b: string) => {
    const [lo, hi] = [a, b].sort()
    return eachDayOfInterval({ start: parseISO(lo), end: parseISO(hi) })
      .map((d) => format(d, 'yyyy-MM-dd'))
      .every((iso) => isSelectable(iso, isBefore(parseISO(iso), today)))
  }

  const handleRangeClick = (iso: string) => {
    if (!onSelectRange) return
    // Sem início, ou intervalo já completo → recomeça a seleção.
    if (!rangeStart || (rangeStart && rangeEnd)) {
      onSelectRange(iso, null)
      return
    }
    // Segundo clique: fecha o intervalo se for depois do início e estiver livre.
    if (iso > rangeStart && rangeIsClear(rangeStart, iso)) {
      // Validar maxDays
      if (maxDays) {
        const daysDiff = eachDayOfInterval({ start: parseISO(rangeStart), end: parseISO(iso) }).length
        if (daysDiff > maxDays) {
          onSelectRange(iso, null) // excede limite → reinicia
          return
        }
      }
      onSelectRange(rangeStart, iso)
    } else onSelectRange(iso, null) // clicou antes/igual ou com dia ocupado no meio → reinicia
  }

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
          const canSelect = !isPast && selectableStates.includes(state)

          // Seleção: modo único vs. intervalo
          const isSingleSelected = mode === 'single' && selected ? isSameDay(day, parseISO(selected)) : false
          const isRangeEdge = mode === 'range' && (iso === rangeStart || iso === rangeEnd)
          const isInRange =
            mode === 'range' && rangeStart && rangeEnd && iso > rangeStart && iso < rangeEnd
          const isSelected = isSingleSelected || isRangeEdge

          return (
            <button
              key={iso}
              type="button"
              disabled={!canSelect}
              onClick={() => {
                if (!canSelect) return
                if (mode === 'range') handleRangeClick(iso)
                else {
                  // Toggle: se já está selecionado, desseleciona
                  if (selected && iso === selected) onSelect?.('')
                  else onSelect?.(iso)
                }
              }}
              className={cn(
                'flex aspect-square items-center justify-center rounded-input text-sm transition-colors',
                isPast && 'cursor-not-allowed text-content-muted/40',
                !isPast && state === 'available' && 'text-content hover:bg-surface-alt',
                state === 'blocked' && 'bg-error/10 text-error',
                state === 'confirmed' && 'bg-success/15 text-success',
                state === 'pending' && 'bg-accent/15 text-accent-hover',
                isInRange && 'bg-primary/15 text-primary',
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
