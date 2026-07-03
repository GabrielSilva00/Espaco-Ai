import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isBefore,
  isWithinInterval,
  parseISO,
  startOfMonth,
  startOfToday,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, FileText, Lock, Plus } from 'lucide-react'
import { Badge, Button, Checkbox, Input, Modal, Select } from '@/components/ui'
import { BookingDetailsModal } from '@/components/host/BookingDetailsModal'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import type { Booking, EventType, PaymentMethod, Space, SpacePeriod } from '@/types'
import {
  EVENT_TYPE_LABELS,
  MANUAL_PAYMENT_LABELS,
  PAYMENT_METHOD_LABELS,
  PERIOD_LABELS,
  manualPaymentDisplay,
} from '@/utils/constants'
import { datesInRange } from '@/utils/pricing'
import { formatBRLShort, formatLongDate, maskCPF, maskPhone } from '@/utils/format'
import { cn } from '@/utils/cn'

type DayInfo = { state: 'available' | 'blocked' | 'confirmed' | 'pending'; booking?: Booking }

type ManualForm = {
  spaceId: string
  date: string
  endDate: string
  period: SpacePeriod | ''
  eventType: EventType
  guests: string
  clientName: string
  clientCpf: string
  clientPhone: string
  clientEmail: string
  paymentMethod: PaymentMethod
  isPaid: boolean
  value: string
}

const emptyManualForm: ManualForm = {
  spaceId: '',
  date: '',
  endDate: '',
  period: '',
  eventType: 'PARTY',
  guests: '',
  clientName: '',
  clientCpf: '',
  clientPhone: '',
  clientEmail: '',
  paymentMethod: 'PIX',
  isPaid: false,
  value: '',
}

const EVENT_TYPE_OPTIONS = (Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((t) => ({
  value: t,
  label: EVENT_TYPE_LABELS[t],
}))

const PAYMENT_METHOD_OPTIONS = (Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => ({
  value: m,
  label: PAYMENT_METHOD_LABELS[m],
}))

/** Nº de dias entre date e endDate (inclusive). Ausente/igual = 1. */
const dayCount = (date: string, endDate?: string) =>
  date && endDate && endDate !== date ? datesInRange(date, endDate).length : 1

export default function CalendarManager() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const hostId = user?.id ?? ''
  const [cursor, setCursor] = useState(startOfMonth(new Date('2026-07-01')))
  const [spaceId, setSpaceId] = useState<string>('')
  const [blockStart, setBlockStart] = useState<string | null>(null)
  const [blockEnd, setBlockEnd] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [manualBlocks, setManualBlocks] = useState<Set<string>>(new Set())
  const [selectedBooking, setSelectedBooking] = useState<{ booking: Booking; space?: Space; client?: string } | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualSaving, setManualSaving] = useState(false)
  const [manualError, setManualError] = useState<string | null>(null)
  const [manual, setManual] = useState<ManualForm>(emptyManualForm)
  const today = startOfToday()

  const { data, reload } = useAsync(async () => {
    const spaces = await api.spaces.byHost(hostId)
    const bookings = await api.bookings.upcomingForHost(hostId)
    const blockedBySpace: Record<string, string[]> = {}
    await Promise.all(
      spaces.map(async (s) => {
        blockedBySpace[s.id] = await api.spaces.blockedDates(s.id)
      }),
    )
    // Resolve o nome dos clientes da plataforma (reservas não manuais) uma vez.
    const clientIds = [...new Set(bookings.filter((b) => !b.isManual).map((b) => b.clientId))]
    const clients = await Promise.all(clientIds.map((id) => api.users.getById(id)))
    const clientNames: Record<string, string> = {}
    clientIds.forEach((id, i) => {
      if (clients[i]) clientNames[id] = clients[i]!.name
    })
    return { spaces, bookings, blockedBySpace, clientNames }
  }, [hostId])

  const activeSpaceId = spaceId || data?.spaces[0]?.id || ''
  const activeSpace = data?.spaces.find((s) => s.id === activeSpaceId)

  // Espaço escolhido dentro do modal de aluguel manual (pode diferir do calendário).
  const manualSpace = data?.spaces.find((s) => s.id === manual.spaceId)
  const manualPeriodOptions = (manualSpace?.pricing ?? []).map((p) => ({
    value: p.period,
    label: PERIOD_LABELS[p.period],
  }))

  /** Valor sugerido = preço do período × nº de dias do intervalo. */
  const suggestedValue = (
    space: Space | undefined,
    period: SpacePeriod | '',
    date?: string,
    endDate?: string,
  ): string => {
    const perDay = space?.pricing.find((p) => p.period === period)?.price ?? 0
    if (!perDay) return ''
    const days = date ? dayCount(date, endDate) : 1
    return String(perDay * days)
  }

  const openManual = (date?: string, endDate?: string) => {
    const startSpace = activeSpace ?? data?.spaces[0]
    const firstPeriod = startSpace?.pricing[0]?.period ?? ''
    const start = date ?? format(today, 'yyyy-MM-dd')
    const end = startSpace?.allowsMultiDay ? endDate ?? '' : ''
    setManualError(null)
    setManual({
      ...emptyManualForm,
      spaceId: startSpace?.id ?? '',
      date: start,
      endDate: end,
      period: firstPeriod,
      value: suggestedValue(startSpace, firstPeriod, start, end),
    })
    setManualOpen(true)
  }

  const submitManual = async () => {
    if (!manual.spaceId) {
      setManualError('Selecione o espaço.')
      return
    }
    if (!manual.period || !manual.clientName.trim() || !manual.value) {
      setManualError('Preencha espaço, período, cliente e valor.')
      return
    }
    if (manual.endDate && manual.endDate < manual.date) {
      setManualError('A data final deve ser igual ou posterior à data inicial.')
      return
    }
    setManualSaving(true)
    setManualError(null)
    try {
      await api.bookings.createManual({
        spaceId: manual.spaceId,
        eventType: manual.eventType,
        date: manual.date,
        endDate: manual.endDate && manual.endDate !== manual.date ? manual.endDate : undefined,
        period: manual.period,
        guestsCount: Number(manual.guests) || 0,
        clientName: manual.clientName.trim(),
        clientCpf: manual.clientCpf.trim() || undefined,
        clientPhone: manual.clientPhone.trim() || undefined,
        clientEmail: manual.clientEmail.trim() || undefined,
        paymentMethod: manual.paymentMethod,
        isPaid: manual.isPaid,
        totalPrice: Number(manual.value),
      })
      setManualOpen(false)
      reload()
    } catch (e) {
      setManualError(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setManualSaving(false)
    }
  }

  const dayMap = useMemo<Record<string, DayInfo>>(() => {
    const map: Record<string, DayInfo> = {}
    if (!data) return map
    data.blockedBySpace[activeSpaceId]?.forEach((iso) => (map[iso] = { state: 'blocked' }))
    data.bookings
      .filter((b) => b.spaceId === activeSpaceId)
      .forEach((b) => {
        // Reservas de múltiplos dias marcam todo o intervalo.
        datesInRange(b.date, b.endDate).forEach((iso) => {
          map[iso] = { state: b.status === 'CONFIRMED' ? 'confirmed' : 'pending', booking: b }
        })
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

  const inBlockRange = (iso: string) => {
    if (!blockStart || !blockEnd) return false
    const [a, b] = [blockStart, blockEnd].sort()
    return isWithinInterval(parseISO(iso), { start: parseISO(a), end: parseISO(b) })
  }

  const clearBlockSelection = () => {
    setBlockStart(null)
    setBlockEnd(null)
  }

  // Seleção por arrastar: pressiona um dia livre (início) e arrasta sobre outros.
  const startDrag = (iso: string) => {
    setSelectedBooking(null)
    setBlockStart(iso)
    setBlockEnd(iso)
    setIsDragging(true)
  }
  const extendDrag = (iso: string) => {
    if (isDragging) setBlockEnd(iso)
  }

  // Encerra o arraste ao soltar o ponteiro em qualquer lugar.
  useEffect(() => {
    if (!isDragging) return
    const up = () => setIsDragging(false)
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [isDragging])

  const selectedDates = useMemo(() => {
    if (!blockStart || !blockEnd) return [] as string[]
    const [a, b] = [blockStart, blockEnd].sort()
    return datesInRange(a, b)
  }, [blockStart, blockEnd])

  // Dias livres (não passados, não reservados/bloqueados) dentro da seleção.
  const freeSelectedDates = useMemo(
    () =>
      selectedDates.filter(
        (iso) => !isBefore(parseISO(iso), today) && (dayMap[iso]?.state ?? 'available') === 'available',
      ),
    [selectedDates, dayMap, today],
  )

  const confirmBlock = () => {
    if (!freeSelectedDates.length) {
      clearBlockSelection()
      return
    }
    const next = new Set(manualBlocks)
    freeSelectedDates.forEach((iso) => next.add(iso))
    setManualBlocks(next)
    clearBlockSelection()
  }

  const reserveSelection = () => {
    if (!blockStart) return
    const [a, b] = [blockStart, blockEnd ?? blockStart].sort()
    const multi = a !== b
    clearBlockSelection()
    openManual(a, multi ? b : undefined)
  }

  const selectBooking = (bk: Booking) => {
    clearBlockSelection()
    setSelectedBooking({
      booking: bk,
      space: data?.spaces.find((s) => s.id === bk.spaceId),
      client: bk.isManual ? bk.clientName ?? undefined : data?.clientNames[bk.clientId],
    })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl">Calendário</h1>
          <p className="text-content-muted">Registre aluguéis, bloqueie datas e veja suas reservas.</p>
        </div>
        <div className="w-full sm:w-60">
          <Select
            options={(data?.spaces ?? []).map((s) => ({ value: s.id, label: s.name }))}
            value={activeSpaceId}
            onChange={(e) => setSpaceId(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="rounded-card border border-line bg-white p-4 sm:p-5">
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
              const selecting = inBlockRange(iso)
              const bk = info.booking
              // Popover de ações ancorado no último dia da seleção (após soltar o arraste).
              const showActions = !isDragging && !!blockStart && blockEnd === iso
              // Alinha o popover conforme a coluna, evitando transbordar a viewport no mobile.
              const col = day.getDay()
              const popoverAlign = col <= 1 ? 'left-0' : col >= 5 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              return (
                <div key={iso} className="relative">
                  <button
                    disabled={isPast}
                    onPointerDown={(e) => {
                      if (isPast) return
                      if (bk) {
                        selectBooking(bk)
                        return
                      }
                      e.preventDefault()
                      startDrag(iso)
                    }}
                    onPointerEnter={() => {
                      if (isDragging && !isPast && !bk) extendDrag(iso)
                    }}
                    className={cn(
                      'relative flex aspect-square w-full touch-none items-center justify-center rounded-input text-sm transition-colors',
                      isPast && 'cursor-not-allowed text-content-muted/40',
                      !isPast && info.state === 'available' && 'hover:bg-surface-alt',
                      info.state === 'blocked' && 'bg-error/10 text-error',
                      info.state === 'confirmed' && 'bg-success/15 text-success',
                      info.state === 'pending' && 'bg-accent/15 text-accent-hover',
                      selecting && 'bg-primary text-white',
                    )}
                  >
                    {day.getDate()}
                    {bk?.isManual && (
                      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
                    )}
                  </button>

                  {/* Ações da seleção, ancoradas abaixo do dia */}
                  {showActions && (
                    <div className={cn('absolute top-full z-20 mt-1 w-48 max-w-[70vw] space-y-1.5 rounded-card border border-line bg-white p-2 text-left shadow-modal', popoverAlign)}>
                      <p className="px-1 text-xs text-content-muted">
                        {freeSelectedDates.length} dia(s) livre(s) selecionado(s)
                      </p>
                      <Button size="sm" className="w-full justify-center" onClick={reserveSelection} disabled={!freeSelectedDates.length}>
                        <Plus className="h-4 w-4" /> Reservar manualmente
                      </Button>
                      <Button size="sm" variant="secondary" className="w-full justify-center" onClick={confirmBlock} disabled={!freeSelectedDates.length}>
                        <Lock className="h-4 w-4" /> Bloquear dia(s)
                      </Button>
                      <button
                        type="button"
                        onClick={clearBlockSelection}
                        className="w-full py-1 text-center text-xs text-content-muted hover:text-content"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-content-muted">
            <Legend className="border border-line bg-white" label="Disponível" />
            <Legend className="bg-success/40" label="Confirmada" />
            <Legend className="bg-accent/40" label="Pendente" />
            <Legend className="bg-error/30" label="Bloqueada" />
          </div>
        </div>

        {/* Detalhe da reserva */}
        <aside className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg">Detalhes</h2>
          {selectedBooking ? (
            <>
              {selectedBooking.booking.isManual && (
                <Badge tone="success" className="mt-3">
                  {MANUAL_PAYMENT_LABELS[manualPaymentDisplay(selectedBooking.booking)]}
                </Badge>
              )}
              <dl className="mt-3 space-y-2 text-sm">
                <Detail label="Cliente" value={selectedBooking.client ?? '—'} />
                <Detail label="Evento" value={EVENT_TYPE_LABELS[selectedBooking.booking.eventType]} />
                <Detail label="Data" value={formatLongDate(selectedBooking.booking.date)} />
                <Detail label="Período" value={PERIOD_LABELS[selectedBooking.booking.period]} />
                <Detail label="Convidados" value={String(selectedBooking.booking.guestsCount)} />
                <Detail label="Valor" value={formatBRLShort(selectedBooking.booking.totalPrice)} />
              </dl>
              <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => setDetailsOpen(true)}>
                Ver detalhes completos
              </Button>
              {selectedBooking.booking.contractId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() =>
                    navigate(`/contrato/${selectedBooking.booking.contractId}`, {
                      state: { from: '/anfitriao/calendario', label: 'Calendário' },
                    })
                  }
                >
                  <FileText className="h-4 w-4" /> Ver contrato
                </Button>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-content-muted">
              Clique em um dia com reserva para ver os detalhes. Em dias livres, clique (ou clique
              e arraste para vários dias) e escolha <strong>Reservar manualmente</strong> ou{' '}
              <strong>Bloquear dia(s)</strong>.
            </p>
          )}
        </aside>
      </div>

      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Registrar aluguel manual">
        <div className="space-y-4">
          <p className="text-sm text-content-muted">
            Para locações combinadas fora da plataforma. O(s) dia(s) fica(m) reservado(s) e
            indisponível(is) para novos clientes.
          </p>
          <Select
            label="Espaço"
            options={(data?.spaces ?? []).map((s) => ({ value: s.id, label: s.name }))}
            value={manual.spaceId}
            onChange={(e) => {
              const nextSpace = data?.spaces.find((s) => s.id === e.target.value)
              const firstPeriod = nextSpace?.pricing[0]?.period ?? ''
              const end = nextSpace?.allowsMultiDay ? manual.endDate : ''
              setManual((m) => ({
                ...m,
                spaceId: e.target.value,
                period: firstPeriod,
                endDate: end,
                value: suggestedValue(nextSpace, firstPeriod, m.date, end),
              }))
            }}
          />
          <div className={cn('grid gap-3', manualSpace?.allowsMultiDay ? 'sm:grid-cols-2' : 'grid-cols-1')}>
            <Input
              label="Data"
              type="date"
              value={manual.date}
              min={format(today, 'yyyy-MM-dd')}
              onChange={(e) =>
                setManual((m) => ({
                  ...m,
                  date: e.target.value,
                  value: suggestedValue(manualSpace, m.period, e.target.value, m.endDate),
                }))
              }
            />
            {manualSpace?.allowsMultiDay && (
              <Input
                label="Data final (opcional)"
                type="date"
                value={manual.endDate}
                min={manual.date || format(today, 'yyyy-MM-dd')}
                onChange={(e) =>
                  setManual((m) => ({
                    ...m,
                    endDate: e.target.value,
                    value: suggestedValue(manualSpace, m.period, m.date, e.target.value),
                  }))
                }
              />
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Período"
              options={manualPeriodOptions}
              placeholder={manualPeriodOptions.length ? undefined : 'Sem preços'}
              value={manual.period}
              onChange={(e) => {
                const period = e.target.value as SpacePeriod
                setManual((m) => ({ ...m, period, value: suggestedValue(manualSpace, period, m.date, m.endDate) }))
              }}
            />
            <Select
              label="Tipo de evento"
              options={EVENT_TYPE_OPTIONS}
              value={manual.eventType}
              onChange={(e) => setManual((m) => ({ ...m, eventType: e.target.value as EventType }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Convidados"
              type="number"
              min={0}
              value={manual.guests}
              onChange={(e) => setManual((m) => ({ ...m, guests: e.target.value }))}
            />
            <Input
              label="Valor (R$)"
              type="number"
              min={0}
              step="0.01"
              hint="Sugerido pelo preço do espaço — pode editar."
              value={manual.value}
              onChange={(e) => setManual((m) => ({ ...m, value: e.target.value }))}
            />
          </div>

          {/* Dados do cliente */}
          <div className="border-t border-line pt-4">
            <p className="mb-3 text-sm font-medium">Dados do cliente</p>
            <div className="space-y-3">
              <Input
                label="Nome"
                placeholder="Quem alugou o espaço"
                value={manual.clientName}
                onChange={(e) => setManual((m) => ({ ...m, clientName: e.target.value }))}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="CPF"
                  placeholder="000.000.000-00"
                  value={manual.clientCpf}
                  onChange={(e) => setManual((m) => ({ ...m, clientCpf: maskCPF(e.target.value) }))}
                />
                <Input
                  label="Telefone"
                  placeholder="(00) 00000-0000"
                  value={manual.clientPhone}
                  onChange={(e) => setManual((m) => ({ ...m, clientPhone: maskPhone(e.target.value) }))}
                />
              </div>
              <Input
                label="E-mail (opcional)"
                type="email"
                value={manual.clientEmail}
                onChange={(e) => setManual((m) => ({ ...m, clientEmail: e.target.value }))}
              />
            </div>
          </div>

          {/* Pagamento */}
          <div className="border-t border-line pt-4">
            <p className="mb-3 text-sm font-medium">Pagamento</p>
            <Select
              label="Forma de pagamento"
              options={PAYMENT_METHOD_OPTIONS}
              value={manual.paymentMethod}
              onChange={(e) => setManual((m) => ({ ...m, paymentMethod: e.target.value as PaymentMethod }))}
            />
            <div className="mt-3">
              <Checkbox
                checked={manual.isPaid}
                onChange={(e) => setManual((m) => ({ ...m, isPaid: e.target.checked }))}
                label="Pagamento já recebido"
              />
            </div>
          </div>

          {manualError && <p className="text-sm text-error">{manualError}</p>}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setManualOpen(false)} disabled={manualSaving}>
              Cancelar
            </Button>
            <Button onClick={submitManual} disabled={manualSaving}>
              {manualSaving ? 'Salvando…' : 'Registrar aluguel'}
            </Button>
          </div>
        </div>
      </Modal>

      <BookingDetailsModal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        booking={selectedBooking?.booking ?? null}
        spaceName={selectedBooking?.space?.name}
        clientName={selectedBooking?.client}
      />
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
