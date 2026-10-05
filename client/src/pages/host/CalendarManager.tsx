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
import { Ban, ChevronLeft, ChevronRight, FileText, Link as LinkIcon, Lock, Plus } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Input, Modal, Select, Textarea, toast } from '@/components/ui'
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
import { availablePeriods, datesInRange, periodsConflict, previousDay } from '@/utils/pricing'
import { getPlatformFeeRate } from '@/utils/platformFee'
import { formatBRL, formatBRLShort, formatLongDate, maskCPF, maskPhone } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Legend } from './calendar/Legend'
import { Detail } from './calendar/Detail'

/** Ocupação de um dia: bloqueio, reserva de dia inteiro e/ou períodos parciais. */
type DayInfo = {
  blocked: boolean
  full?: Booking
  partials: { period: SpacePeriod; booking: Booking }[]
}

const PARTIAL_ORDER: SpacePeriod[] = ['MORNING', 'AFTERNOON', 'EVENING']

/** Mínimo do motivo de cancelamento — espelha a RPC `host_cancel_booking` (0044). */
const MIN_CANCEL_REASON = 10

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
  const [cursor, setCursor] = useState(startOfMonth(new Date()))
  const [spaceId, setSpaceId] = useState<string>('')
  const [blockStart, setBlockStart] = useState<string | null>(null)
  const [blockEnd, setBlockEnd] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [selectedBlocked, setSelectedBlocked] = useState<string | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)
  const [selectedBooking, setSelectedBooking] = useState<{ booking: Booking; space?: Space; client?: string } | null>(null)
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null)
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

  /** Períodos já ocupados (reserva/manual/bloqueio) de um espaço em uma data. */
  const occupiedPeriodsOn = (spaceId: string, iso: string): SpacePeriod[] => {
    if (!iso || !data) return []
    const occ = new Set<SpacePeriod>()
    for (const b of data.bookings) {
      if (b.spaceId !== spaceId || b.status === 'CANCELLED') continue
      if (datesInRange(b.date, b.endDate).includes(iso)) occ.add(b.period)
      if (b.startsPreviousEvening && previousDay(b.date) === iso) occ.add('EVENING')
    }
    // Um dia em blockedDates sem reserva = bloqueio real (dia inteiro). Datas de
    // aluguéis manuais também vêm nessa lista, mas aí a reserva acima já cobre o
    // período correto — não tratamos o dia como bloqueado por inteiro.
    const isBlocked = (data.blockedBySpace[spaceId] ?? []).includes(iso)
    if (isBlocked && occ.size === 0) occ.add('FULL_DAY')
    return [...occ]
  }

  /** Períodos que ainda podem ser alugados de um espaço em uma data. */
  const freePeriodsFor = (space: Space | undefined, iso: string) => {
    if (!space || !iso) return space ? availablePeriods(space) : []
    const occ = occupiedPeriodsOn(space.id, iso)
    return availablePeriods(space).filter((p) => !occ.some((o) => periodsConflict(o, p.period)))
  }

  // No modal manual, ofertar só os períodos livres da data escolhida.
  const manualFreePeriods = freePeriodsFor(manualSpace, manual.date)
  const manualPeriodOptions = manualFreePeriods.map((p) => ({
    value: p.period,
    label: `${PERIOD_LABELS[p.period]}${p.checkIn && p.checkOut ? ` (${p.checkIn}–${p.checkOut})` : ''}`,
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
    const start = date ?? format(today, 'yyyy-MM-dd')
    // Já abre com o primeiro período LIVRE daquela data.
    const firstPeriod = (startSpace ? freePeriodsFor(startSpace, start)[0]?.period : undefined) ?? ''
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
        // Sempre não pago: quitação só pelo link de pagamento (Mercado Pago).
        isPaid: false,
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
    const ensure = (iso: string) => (map[iso] ??= { blocked: false, partials: [] })
    data.blockedBySpace[activeSpaceId]?.forEach((iso) => {
      ensure(iso).blocked = true
    })
    data.bookings
      .filter((b) => b.spaceId === activeSpaceId)
      .forEach((b) => {
        // Reservas de múltiplos dias marcam todo o intervalo. Dia inteiro toma
        // o dia; períodos (manhã/tarde/noite) só marcam a faixa correspondente.
        datesInRange(b.date, b.endDate).forEach((iso) => {
          const d = ensure(iso)
          d.blocked = false // blockedDates inclui datas de aluguéis manuais — a reserva prevalece
          if (b.period === 'FULL_DAY') d.full = b
          else d.partials.push({ period: b.period, booking: b })
        })
        if (b.startsPreviousEvening) {
          const d = ensure(previousDay(b.date))
          d.blocked = false
          if (!d.partials.some((p) => p.period === 'EVENING')) {
            d.partials.push({ period: 'EVENING', booking: b })
          }
        }
      })
    return map
  }, [data, activeSpaceId])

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
      selectedDates.filter((iso) => {
        if (isBefore(parseISO(iso), today)) return false
        const d = dayMap[iso]
        return !d || (!d.blocked && !d.full && d.partials.length === 0)
      }),
    [selectedDates, dayMap, today],
  )

  const confirmBlock = async () => {
    if (!freeSelectedDates.length) {
      clearBlockSelection()
      return
    }
    const dates = [...freeSelectedDates]
    clearBlockSelection()
    setBlockBusy(true)
    try {
      await api.spaces.blockDates(activeSpaceId, dates)
      reload()
    } finally {
      setBlockBusy(false)
    }
  }

  const unblock = async (iso: string) => {
    setBlockBusy(true)
    try {
      await api.spaces.unblockDate(activeSpaceId, iso)
      setSelectedBlocked(null)
      reload()
    } finally {
      setBlockBusy(false)
    }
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
    setSelectedBlocked(null)
    setSelectedBooking({
      booking: bk,
      space: data?.spaces.find((s) => s.id === bk.spaceId),
      client: bk.isManual ? bk.clientName ?? undefined : data?.clientNames[bk.clientId],
    })
  }

  const selectDay = (iso: string, info: DayInfo) => {
    setSelectedDayIso(iso)
    const bk = info.full ?? info.partials[0]?.booking
    if (bk) selectBooking(bk)
  }

  /** Reservas do dia selecionado (para alternar entre períodos no painel). */
  const selectedDayBookings = useMemo(() => {
    if (!selectedDayIso) return []
    const d = dayMap[selectedDayIso]
    if (!d) return []
    const list: { label: string; booking: Booking }[] = []
    if (d.full) list.push({ label: PERIOD_LABELS.FULL_DAY, booking: d.full })
    for (const p of d.partials) {
      if (!list.some((x) => x.booking.id === p.booking.id)) {
        list.push({ label: PERIOD_LABELS[p.period], booking: p.booking })
      }
    }
    return list
  }, [selectedDayIso, dayMap])

  // Ações do link de pagamento (aluguéis manuais) no painel Detalhes
  const [linkBusy, setLinkBusy] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  const refreshSelected = async (bookingId: string) => {
    reload()
    const updated = await api.bookings.getById(bookingId)
    if (updated) {
      setSelectedBooking((prev) => (prev ? { ...prev, booking: updated } : prev))
    }
  }

  const generateLink = async (bk: Booking) => {
    setLinkBusy(true)
    try {
      await api.bookings.generatePaymentLink(bk.id)
      await refreshSelected(bk.id)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar o link.')
    } finally {
      setLinkBusy(false)
    }
  }

  const copyLink = async (bk: Booking) => {
    if (!bk.paymentLinkToken) return
    const url = `${window.location.origin}/pagar/${bk.paymentLinkToken}`
    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      toast.success('Link de pagamento copiado')
      setTimeout(() => setLinkCopied(false), 2000)
    } catch {
      window.prompt('Copie o link de pagamento:', url)
    }
  }

  // Confirmação via diálogo próprio (não `window.confirm`, que trava a página e foge do visual)
  const [linkCancelTarget, setLinkCancelTarget] = useState<Booking | null>(null)
  const cancelLink = (bk: Booking) => setLinkCancelTarget(bk)
  const doCancelLink = async (bk: Booking) => {
    setLinkBusy(true)
    try {
      await api.bookings.cancelPaymentLink(bk.id)
      await refreshSelected(bk.id)
      toast.success('Link de pagamento cancelado')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível cancelar o link.')
    } finally {
      setLinkBusy(false)
    }
  }

  // Cancelamento da reserva pelo anfitrião: motivo obrigatório, reembolso
  // integral ao cliente e e-mail de aviso (disparado pela Edge Function).
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  const openCancel = () => {
    setCancelReason('')
    setCancelError(null)
    setCancelOpen(true)
  }

  const submitCancel = async () => {
    const bk = selectedBooking?.booking
    if (!bk) return
    // Mesmo mínimo da RPC host_cancel_booking (0044): valida antes de ir na rede.
    if (cancelReason.trim().length < MIN_CANCEL_REASON) {
      setCancelError(`Descreva o motivo com pelo menos ${MIN_CANCEL_REASON} caracteres.`)
      return
    }
    setCancelBusy(true)
    setCancelError(null)
    try {
      await api.bookings.hostCancel(bk.id, cancelReason.trim())
      setCancelOpen(false)
      await refreshSelected(bk.id)
    } catch (e) {
      setCancelError(e instanceof Error ? e.message : 'Não foi possível cancelar a reserva.')
    } finally {
      setCancelBusy(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Calendário</h1>
          <p className="text-content-muted">Registre aluguéis, bloqueie datas e veja suas reservas.</p>
        </div>
        <div className="w-full sm:w-60">
          <Select
            aria-label="Selecione o espaço"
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
            <span className="font-display text-lg">
              {(() => {
                const m = format(cursor, "MMMM 'de' yyyy", { locale: ptBR })
                return m.charAt(0).toUpperCase() + m.slice(1)
              })()}
            </span>
            <button onClick={() => setCursor((c) => addMonths(c, 1))} className="rounded-input p-1.5 hover:bg-surface-alt" aria-label="Próximo mês">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-xs font-medium text-content-muted">
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5 select-none">
            {Array.from({ length: days.blanks }).map((_, i) => (
              <span key={`b-${i}`} />
            ))}
            {days.all.map((day) => {
              const iso = format(day, 'yyyy-MM-dd')
              const isPast = isBefore(day, today)
              const info = dayMap[iso]
              const full = info?.full
              const partials = info?.partials ?? []
              const blocked = !!info?.blocked
              const hasBooking = !!full || partials.length > 0
              const isManualDay = full?.isManual || partials.some((p) => p.booking.isManual)
              const selecting = inBlockRange(iso)
              // Popover de ações ancorado no último dia da seleção (após soltar o arraste).
              const showActions = !isDragging && !!blockStart && blockEnd === iso
              // Alinha o popover conforme a coluna, evitando transbordar a viewport no mobile.
              const col = day.getDay()
              const popoverAlign = col <= 1 ? 'left-0' : col >= 5 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              // Nome acessível: data por extenso + estado do dia.
              const dayStatusText = isPast
                ? 'indisponível'
                : blocked
                  ? 'bloqueado'
                  : full
                    ? 'reservado (dia inteiro)'
                    : partials.length > 0
                      ? 'parcialmente reservado'
                      : 'livre'
              const dayAriaLabel = `${day.toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })} — ${dayStatusText}`
              return (
                <div key={iso} className="relative">
                  <button
                    disabled={isPast}
                    aria-label={dayAriaLabel}
                    onPointerDown={(e) => {
                      if (isPast) return
                      if (blocked) {
                        // Data bloqueada: seleciona para permitir desbloquear.
                        clearBlockSelection()
                        setSelectedBooking(null)
                        setSelectedDayIso(null)
                        setSelectedBlocked(iso)
                        return
                      }
                      if (hasBooking) {
                        selectDay(iso, info!)
                        return
                      }
                      // Clicar de novo no dia já selecionado desmarca.
                      if (!isDragging && blockStart === iso && blockEnd === iso) {
                        clearBlockSelection()
                        return
                      }
                      e.preventDefault()
                      startDrag(iso)
                    }}
                    onPointerEnter={() => {
                      if (isDragging && !isPast && !hasBooking && !blocked) extendDrag(iso)
                    }}
                    className={cn(
                      'relative flex min-h-[3rem] w-full touch-none flex-col items-center justify-center gap-1 rounded-input border text-sm font-medium transition-colors sm:min-h-[3.75rem] sm:text-base',
                      isPast && 'cursor-not-allowed border-transparent text-content-muted/40',
                      !isPast && !hasBooking && !blocked && 'border-transparent hover:bg-surface-alt',
                      // Bloqueado = cor invertida (vermelho sólido)
                      blocked && 'border-error bg-error text-white',
                      blocked && selectedBlocked === iso && 'ring-2 ring-error ring-offset-1',
                      full && full.status === 'CONFIRMED' && 'border-success/40 bg-success/20 text-success',
                      full && full.status !== 'CONFIRMED' && 'border-accent/40 bg-accent/20 text-accent-hover',
                      !full && partials.length > 0 && 'border-line bg-white',
                      selecting && 'border-content bg-content text-white',
                    )}
                  >
                    {day.getDate()}
                    {/* Períodos parciais reservados: marcadores M/T/N na base da célula */}
                    {!full && partials.length > 0 && (
                      <span className="flex gap-0.5" aria-hidden>
                        {PARTIAL_ORDER.filter((p) => partials.some((x) => x.period === p)).map((p) => {
                          const entry = partials.find((x) => x.period === p)!
                          return (
                            <span
                              key={p}
                              className={cn(
                                'h-1.5 w-3.5 rounded-full',
                                entry.booking.status === 'CONFIRMED' ? 'bg-success' : 'bg-accent',
                              )}
                            />
                          )
                        })}
                      </span>
                    )}
                    {isManualDay && (
                      <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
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
            <Legend className="bg-success/40" label="Dia inteiro confirmado" />
            <Legend className="bg-accent/40" label="Pendente" />
            <Legend className="bg-error" label="Bloqueado" />
            <span className="flex items-center gap-1.5">
              <span className="flex gap-0.5">
                <span className="inline-block h-1.5 w-3.5 rounded-full bg-success" />
              </span>
              Período reservado (demais períodos livres)
            </span>
          </div>
        </div>

        {/* Detalhe da reserva */}
        <aside className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg">Detalhes</h2>
          {selectedBooking ? (
            <>
              {/* Dia com mais de uma reserva (períodos diferentes): alternador */}
              {selectedDayBookings.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedDayBookings.map((entry) => (
                    <button
                      key={entry.booking.id}
                      type="button"
                      onClick={() => selectBooking(entry.booking)}
                      className={cn(
                        'rounded-badge border px-2.5 py-1 text-xs font-medium',
                        selectedBooking.booking.id === entry.booking.id
                          ? 'border-content bg-content text-white'
                          : 'border-line text-content-muted hover:border-primary/50',
                      )}
                    >
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
              {selectedBooking.booking.isManual && (
                <Badge tone="success" className="mt-3">
                  {MANUAL_PAYMENT_LABELS[manualPaymentDisplay(selectedBooking.booking)]}
                </Badge>
              )}
              <dl className="mt-3 space-y-2 text-sm">
                <Detail label="Cliente" value={selectedBooking.client ?? '—'} />
                <Detail label="Evento" value={EVENT_TYPE_LABELS[selectedBooking.booking.eventType]} />
                <Detail label="Data" value={formatLongDate(selectedBooking.booking.date)} />
                <Detail
                  label="Período"
                  value={
                    selectedBooking.booking.startsPreviousEvening
                      ? `${PERIOD_LABELS[selectedBooking.booking.period]} + noite anterior`
                      : PERIOD_LABELS[selectedBooking.booking.period]
                  }
                />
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

              {/* Cobrança de aluguéis manuais: link de pagamento */}
              {selectedBooking.booking.isManual && !selectedBooking.booking.isPaid && (
                <div className="mt-4 space-y-2 border-t border-line pt-4">
                  {!selectedBooking.booking.paymentLinkToken ? (
                    <>
                      <Button
                        size="sm"
                        className="w-full"
                        loading={linkBusy}
                        onClick={() => void generateLink(selectedBooking.booking)}
                      >
                        <LinkIcon className="h-4 w-4" /> Gerar link de pagamento
                      </Button>
                      <p className="text-xs text-content-muted">
                        O cliente paga online (Pix ou cartão) aceitando as regras da casa e o
                        contrato digital — gerado junto com o link. O valor entra como{' '}
                        <strong>a receber</strong> no Financeiro e só é confirmado quando o
                        pagamento cai. Líquido após a taxa de serviço:{' '}
                        <strong>
                          {formatBRL(
                            selectedBooking.booking.totalPrice -
                              Math.round(selectedBooking.booking.totalPrice * getPlatformFeeRate()),
                          )}
                        </strong>
                        .
                      </p>
                    </>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => void copyLink(selectedBooking.booking)}
                      >
                        {linkCopied ? 'Link copiado!' : 'Copiar link de pagamento'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="w-full text-error"
                        loading={linkBusy}
                        onClick={() => void cancelLink(selectedBooking.booking)}
                      >
                        Cancelar link de pagamento
                      </Button>
                    </>
                  )}
                </div>
              )}

              {selectedBooking.booking.status !== 'CANCELLED' && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-4 w-full text-error"
                  onClick={openCancel}
                >
                  <Ban className="h-4 w-4" /> Cancelar reserva
                </Button>
              )}
              {selectedBooking.booking.status === 'CANCELLED' &&
                selectedBooking.booking.cancellationReason && (
                  <div className="mt-4 rounded-card bg-surface-alt p-3">
                    <p className="text-xs font-medium text-content-muted">Motivo do cancelamento</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">
                      {selectedBooking.booking.cancellationReason}
                    </p>
                  </div>
                )}

              {/* Dia parcialmente ocupado: mostra o que está livre e permite alugar */}
              {selectedDayIso && !dayMap[selectedDayIso]?.full && activeSpace && (() => {
                const free = freePeriodsFor(activeSpace, selectedDayIso)
                return (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="text-xs font-medium text-content-muted">
                      Períodos livres em {formatLongDate(selectedDayIso)}
                    </p>
                    {free.length > 0 ? (
                      <>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {free.map((p) => (
                            <span
                              key={p.period}
                              className="rounded-badge bg-success-soft px-2 py-0.5 text-xs font-medium text-success"
                            >
                              {PERIOD_LABELS[p.period]}
                            </span>
                          ))}
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-3 w-full"
                          onClick={() => openManual(selectedDayIso)}
                        >
                          <Plus className="h-4 w-4" /> Alugar período livre
                        </Button>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-content-muted">
                        Nenhum período livre neste dia.
                      </p>
                    )}
                  </div>
                )
              })()}
            </>
          ) : selectedBlocked ? (
            <div className="mt-3">
              <Badge tone="error">Data bloqueada</Badge>
              <p className="mt-3 text-sm text-content">{formatLongDate(selectedBlocked)}</p>
              <p className="mt-1 text-sm text-content-muted">
                Esta data está bloqueada e indisponível para reservas.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4 w-full"
                loading={blockBusy}
                onClick={() => void unblock(selectedBlocked)}
              >
                <Lock className="h-4 w-4" /> Desbloquear data
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-content-muted">
              Clique em um dia com reserva para ver os detalhes. Em dias livres, clique (ou clique
              e arraste para vários dias) e escolha <strong>Reservar manualmente</strong> ou{' '}
              <strong>Bloquear dia(s)</strong>. Para desbloquear, clique numa data bloqueada.
            </p>
          )}
        </aside>
      </div>

      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Registrar aluguel manual">
        <div className="space-y-4">
          <p className="rounded-input bg-surface-alt/60 px-3 py-2.5 text-sm text-content-muted">
            Para locações combinadas fora da plataforma. O(s) dia(s) fica(m) reservado(s) e
            indisponível(is) para novos clientes.
          </p>
          <p className="text-xs font-semibold uppercase tracking-wide text-content-muted">Reserva</p>
          <Select
            label="Espaço"
            options={(data?.spaces ?? []).map((s) => ({ value: s.id, label: s.name }))}
            value={manual.spaceId}
            onChange={(e) => {
              const nextSpace = data?.spaces.find((s) => s.id === e.target.value)
              const firstPeriod = (nextSpace ? freePeriodsFor(nextSpace, manual.date)[0]?.period : undefined) ?? ''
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
              onChange={(e) => {
                const nextDate = e.target.value
                // Se o período atual não estiver mais livre na nova data, ajusta.
                const free = freePeriodsFor(manualSpace, nextDate)
                const period =
                  free.some((p) => p.period === manual.period) ? manual.period : free[0]?.period ?? ''
                setManual((m) => ({
                  ...m,
                  date: nextDate,
                  period,
                  value: suggestedValue(manualSpace, period, nextDate, m.endDate),
                }))
              }}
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
            <div>
              <Select
                label="Período"
                options={manualPeriodOptions}
                placeholder={manualPeriodOptions.length ? undefined : 'Nenhum período livre'}
                value={manual.period}
                onChange={(e) => {
                  const period = e.target.value as SpacePeriod
                  setManual((m) => ({ ...m, period, value: suggestedValue(manualSpace, period, m.date, m.endDate) }))
                }}
              />
              {manualSpace && manual.date && manualPeriodOptions.length === 0 && (
                <p role="alert" className="mt-1 text-sm font-medium text-error">
                  Todos os períodos desta data já estão reservados ou bloqueados.
                </p>
              )}
            </div>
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
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-content-muted">Dados do cliente</p>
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
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-content-muted">Pagamento</p>
            <Select
              label="Forma de pagamento"
              options={PAYMENT_METHOD_OPTIONS}
              value={manual.paymentMethod}
              onChange={(e) => setManual((m) => ({ ...m, paymentMethod: e.target.value as PaymentMethod }))}
            />
            <p className="mt-3 text-xs text-content-muted">
              O aluguel é registrado como <strong>não pago</strong>. Para receber, gere o link de
              pagamento no painel Detalhes da reserva.
            </p>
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

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancelar a reserva do cliente"
      >
        <div className="space-y-4">
          <p className="text-sm text-content-muted">
            O cliente recebe um <strong>e-mail com o motivo</strong> que você escrever abaixo. Como
            o cancelamento parte de você, o <strong>reembolso é integral</strong>
            {selectedBooking ? ` (${formatBRL(selectedBooking.booking.totalPrice)})` : ''} — sem
            desconto por antecedência. A data volta a ficar livre no calendário e o contrato é
            cancelado.
          </p>
          <Textarea
            label="Motivo do cancelamento"
            rows={4}
            placeholder="Ex.: houve um problema estrutural no salão e não conseguiremos receber o evento nesta data."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          {cancelError && <p className="text-sm text-error">{cancelError}</p>}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setCancelOpen(false)} disabled={cancelBusy}>
              Voltar
            </Button>
            <Button
              variant="secondary"
              className="text-error"
              loading={cancelBusy}
              onClick={() => void submitCancel()}
            >
              Cancelar reserva e avisar o cliente
            </Button>
          </div>
        </div>
      </Modal>

      <BookingDetailsModal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        booking={selectedBooking?.booking ?? null}
        spaceName={selectedBooking?.space?.name}
        space={selectedBooking?.space}
        clientName={selectedBooking?.client}
      />
      <ConfirmDialog
        open={!!linkCancelTarget}
        onClose={() => setLinkCancelTarget(null)}
        onConfirm={() => (linkCancelTarget ? doCancelLink(linkCancelTarget) : undefined)}
        title="Cancelar link de pagamento?"
        description='O contrato e o valor "a receber" no Financeiro também serão cancelados.'
        confirmLabel="Cancelar link"
        cancelLabel="Manter link"
        danger
      />
    </div>
  )
}

