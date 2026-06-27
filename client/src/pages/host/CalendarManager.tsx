import { useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isBefore,
  isWithinInterval,
  startOfMonth,
  startOfToday,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { Button, Select } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import type { Booking, Space } from '@/types'
import { EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { formatBRLShort, formatLongDate } from '@/utils/format'
import { cn } from '@/utils/cn'

type DayInfo = { state: 'available' | 'blocked' | 'confirmed' | 'pending'; booking?: Booking }

export default function CalendarManager() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [cursor, setCursor] = useState(startOfMonth(new Date('2026-07-01')))
  const [spaceId, setSpaceId] = useState<string>('')
  const [dragStart, setDragStart] = useState<string | null>(null)
  const [dragEnd, setDragEnd] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [manualBlocks, setManualBlocks] = useState<Set<string>>(new Set())
  const [selectedBooking, setSelectedBooking] = useState<{ booking: Booking; space?: Space; client?: string } | null>(null)
  const today = startOfToday()

  const { data } = useAsync(async () => {
    const spaces = await api.spaces.byHost(hostId)
    const bookings = await api.bookings.upcomingForHost(hostId)
    const blockedBySpace: Record<string, string[]> = {}
    await Promise.all(
      spaces.map(async (s) => {
        blockedBySpace[s.id] = await api.spaces.blockedDates(s.id)
      }),
    )
    return { spaces, bookings, blockedBySpace }
  }, [hostId])

  const activeSpaceId = spaceId || data?.spaces[0]?.id || ''

  const dayMap = useMemo<Record<string, DayInfo>>(() => {
    const map: Record<string, DayInfo> = {}
    if (!data) return map
    data.blockedBySpace[activeSpaceId]?.forEach((iso) => (map[iso] = { state: 'blocked' }))
    data.bookings
      .filter((b) => b.spaceId === activeSpaceId)
      .forEach((b) => {
        map[b.date] = { state: b.status === 'CONFIRMED' ? 'confirmed' : 'pending', booking: b }
      })
    manualBlocks.forEach((iso) => {
      if (!map[iso]) map[iso] = { state: 'blocked' }
    })
    return map
  }, [data, activeSpaceId, manualBlocks])

  const days = useMemo(() => {
    const start = startOfMonth(cursor)
    return { all: eachDayOfInterval({ start, end: endOfMonth(cursor) }), blanks: start.getDay() }
  }, [cursor])

  const inDragRange = (iso: string) => {
    if (!dragStart || !dragEnd) return false
    const [a, b] = [dragStart, dragEnd].sort()
    return isWithinInterval(new Date(iso), { start: new Date(a), end: new Date(b) })
  }

  const pendingBlockCount = useMemo(() => {
    if (!dragStart || !dragEnd) return 0
    const [a, b] = [dragStart, dragEnd].sort()
    return eachDayOfInterval({ start: new Date(a), end: new Date(b) }).filter(
      (d) => !isBefore(d, today) && (dayMap[format(d, 'yyyy-MM-dd')]?.state ?? 'available') === 'available',
    ).length
  }, [dragStart, dragEnd, dayMap, today])

  const confirmBlock = () => {
    if (!dragStart || !dragEnd) return
    const [a, b] = [dragStart, dragEnd].sort()
    const next = new Set(manualBlocks)
    eachDayOfInterval({ start: new Date(a), end: new Date(b) }).forEach((d) => {
      const iso = format(d, 'yyyy-MM-dd')
      if (!isBefore(d, today) && (dayMap[iso]?.state ?? 'available') === 'available') next.add(iso)
    })
    setManualBlocks(next)
    setDragStart(null)
    setDragEnd(null)
  }

  return (
    <div onMouseUp={() => setDragging(false)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl">Calendário</h1>
          <p className="text-content-muted">Bloqueie datas e visualize suas reservas.</p>
        </div>
        <div className="w-60">
          <Select
            options={(data?.spaces ?? []).map((s) => ({ value: s.id, label: s.name }))}
            value={activeSpaceId}
            onChange={(e) => setSpaceId(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="rounded-card border border-line bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <button onClick={() => setCursor((c) => addMonths(c, -1))} className="rounded-input p-1.5 hover:bg-surface-alt" aria-label="Mês anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-lg capitalize">{format(cursor, "MMMM 'de' yyyy", { locale: ptBR })}</span>
            <button onClick={() => setCursor((c) => addMonths(c, 1))} className="rounded-input p-1.5 hover:bg-surface-alt" aria-label="Próximo mês">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-content-muted">
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 select-none">
            {Array.from({ length: days.blanks }).map((_, i) => (
              <span key={`b-${i}`} />
            ))}
            {days.all.map((day) => {
              const iso = format(day, 'yyyy-MM-dd')
              const isPast = isBefore(day, today)
              const info = dayMap[iso] ?? { state: 'available' as const }
              const selecting = inDragRange(iso)
              return (
                <button
                  key={iso}
                  disabled={isPast}
                  onMouseDown={() => {
                    if (isPast) return
                    if (info.booking) {
                      setSelectedBooking({
                        booking: info.booking,
                        space: data?.spaces.find((s) => s.id === activeSpaceId),
                      })
                      return
                    }
                    setDragging(true)
                    setDragStart(iso)
                    setDragEnd(iso)
                  }}
                  onMouseEnter={() => dragging && setDragEnd(iso)}
                  className={cn(
                    'flex aspect-square items-center justify-center rounded-input text-sm transition-colors',
                    isPast && 'cursor-not-allowed text-content-muted/40',
                    !isPast && info.state === 'available' && 'hover:bg-surface-alt',
                    info.state === 'blocked' && 'bg-error/10 text-error',
                    info.state === 'confirmed' && 'bg-success/15 text-success',
                    info.state === 'pending' && 'bg-accent/15 text-accent-hover',
                    selecting && 'bg-primary text-white',
                  )}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-content-muted">
            <Legend className="border border-line bg-white" label="Disponível" />
            <Legend className="bg-success/40" label="Confirmada" />
            <Legend className="bg-accent/40" label="Pendente" />
            <Legend className="bg-error/30" label="Bloqueada" />
          </div>

          {pendingBlockCount > 0 && (
            <div className="mt-4 flex items-center justify-between rounded-input bg-surface-alt px-4 py-3">
              <span className="text-sm">Bloquear {pendingBlockCount} dia(s) selecionado(s)?</span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => { setDragStart(null); setDragEnd(null) }}>
                  Cancelar
                </Button>
                <Button size="sm" onClick={confirmBlock}>
                  <Lock className="h-4 w-4" /> Bloquear
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Detalhe da reserva */}
        <aside className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg">Detalhes</h2>
          {selectedBooking ? (
            <dl className="mt-3 space-y-2 text-sm">
              <Detail label="Evento" value={EVENT_TYPE_LABELS[selectedBooking.booking.eventType]} />
              <Detail label="Data" value={formatLongDate(selectedBooking.booking.date)} />
              <Detail label="Período" value={PERIOD_LABELS[selectedBooking.booking.period]} />
              <Detail label="Convidados" value={String(selectedBooking.booking.guestsCount)} />
              <Detail label="Valor" value={formatBRLShort(selectedBooking.booking.totalPrice)} />
            </dl>
          ) : (
            <p className="mt-3 text-sm text-content-muted">
              Clique em um dia com reserva para ver os detalhes, ou arraste sobre dias livres para
              bloqueá-los.
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-[3px] ${className}`} />
      {label}
    </span>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-content-muted">{label}</dt>
      <dd className="font-medium text-content">{value}</dd>
    </div>
  )
}
