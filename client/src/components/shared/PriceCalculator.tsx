import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, LogIn, LogOut } from 'lucide-react'
import { addDays, format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { BookingAddon, EventType, Space, SpacePeriod } from '@/types'
import type { SpaceOccupancy } from '@/services/api'
import { Button, Select } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useBookingStore } from '@/stores/bookingStore'
import { availablePeriods, computeRangeBreakdown, datesInRange, periodsConflict } from '@/utils/pricing'
import { formatBRL, formatLongDate } from '@/utils/format'
import { ADDON_PRICING_LABELS, EVENT_TYPE_LABELS, PERIOD_HOURS, PERIOD_LABELS } from '@/utils/constants'

interface PriceCalculatorProps {
  space: Space
  date: string | null
  endDate?: string | null
  /** Ocupação por dia+período (períodos já reservados/bloqueados). */
  occupancy?: SpaceOccupancy[]
  onRequestDate?: () => void
}

const ALL_EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as EventType[]

/**
 * Resultado de mapear a escolha de período por dia para o modelo de reserva
 * (período único + eventualmente "começa na noite anterior").
 */
interface MappedBooking {
  date: string
  endDate: string | null
  period: SpacePeriod
  startsPreviousEvening: boolean
}

export function PriceCalculator({ space, date, endDate, occupancy, onRequestDate }: PriceCalculatorProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const setDraft = useBookingStore((s) => s.setDraft)

  const periods = availablePeriods(space)
  const eventOptions = space.eventTypes.includes('ANY')
    ? ALL_EVENT_TYPES.filter((t) => t !== 'ANY')
    : space.eventTypes
  const [eventType, setEventType] = useState<EventType>(eventOptions[0])
  const [guests, setGuests] = useState<number | ''>('')
  const [chosenAddons, setChosenAddons] = useState<string[]>([])
  // Período escolhido para cada dia selecionado (chave = data ISO).
  const [dayPeriods, setDayPeriods] = useState<Record<string, SpacePeriod>>({})

  const guestsNum = typeof guests === 'number' && guests > 0 ? guests : 1
  const resolvedAddons: BookingAddon[] = useMemo(
    () =>
      space.addons
        .filter((a) => a.isMandatory || chosenAddons.includes(a.id))
        .map((a) => ({
          addonId: a.id,
          name: a.name,
          quantity: a.pricingType === 'PER_GUEST' ? guestsNum : 1,
          price: a.price,
        })),
    [space.addons, chosenAddons, guestsNum],
  )

  const selectedDays = date ? datesInRange(date, endDate) : []
  const occ = occupancy ?? []

  /** Períodos ainda livres em um dia. */
  const freePeriodsForDay = (iso: string) => {
    const taken = occ.filter((o) => o.date === iso).map((o) => o.period)
    return periods.filter((p) => !taken.some((t) => periodsConflict(t, p.period)))
  }
  const periodOf = (iso: string): SpacePeriod | undefined => {
    const free = freePeriodsForDay(iso)
    const chosen = dayPeriods[iso]
    if (chosen && free.some((p) => p.period === chosen)) return chosen
    return free[0]?.period
  }

  // Mapeia a escolha por dia para o modelo de reserva.
  const mapped: MappedBooking | null = useMemo(() => {
    if (!selectedDays.length) return null
    const entries = selectedDays.map((iso) => ({ iso, period: periodOf(iso) }))
    if (entries.some((e) => !e.period)) return null
    const first = entries[0].period as SpacePeriod
    const uniform = entries.every((e) => e.period === first)
    if (uniform) {
      return {
        date: selectedDays[0],
        endDate: selectedDays.length > 1 ? selectedDays[selectedDays.length - 1] : null,
        period: first,
        startsPreviousEvening: false,
      }
    }
    // Noite no 1º dia + Dia inteiro nos demais → começa na noite anterior.
    const nightThenFull =
      selectedDays.length >= 2 &&
      entries[0].period === 'EVENING' &&
      entries.slice(1).every((e) => e.period === 'FULL_DAY')
    if (nightThenFull) {
      return {
        date: selectedDays[1],
        endDate: selectedDays.length > 2 ? selectedDays[selectedDays.length - 1] : null,
        period: 'FULL_DAY',
        startsPreviousEvening: true,
      }
    }
    return null // combinação não suportada
  }, [selectedDays.join(','), dayPeriods, occ])

  const breakdown = useMemo(
    () => (mapped ? computeRangeBreakdown({ space, ...mapped, addons: resolvedAddons }) : null),
    [space, mapped, resolvedAddons],
  )

  const overCapacity = guests !== '' && guests > space.capacityStanding
  const guestsMissing = guests === '' || guests < 1
  const comboInvalid = selectedDays.length > 0 && !mapped

  const reserve = () => {
    if (!date) {
      onRequestDate?.()
      return
    }
    if (!mapped || guestsMissing || overCapacity) return
    setDraft({
      space,
      eventType,
      date: mapped.date,
      endDate: mapped.endDate,
      period: mapped.period,
      startsPreviousEvening: mapped.startsPreviousEvening,
      guestsCount: guests as number,
      addons: resolvedAddons,
    })
    navigate(isAuthenticated ? '/checkout' : '/entrar', {
      state: isAuthenticated ? undefined : { from: { pathname: '/checkout' } },
    })
  }

  /**
   * Entrada no primeiro dia e saída no último, quando a reserva é contínua
   * (Dia inteiro em todos os dias, ou Noite seguida de Dia inteiro). Períodos
   * parciais repetidos (ex.: Manhã em 2 dias) não são contínuos: o espaço é
   * devolvido ao fim de cada período.
   */
  const schedule = (() => {
    if (!mapped || selectedDays.length === 0) return null
    const main = space.pricing.find((p) => p.period === mapped.period)
    const evening = space.pricing.find((p) => p.period === 'EVENING')
    const lastDay = selectedDays[selectedDays.length - 1]
    const dayLabel = (iso: string) => {
      const t = format(parseISO(iso), "EEE, d 'de' MMM", { locale: ptBR })
      return t.charAt(0).toUpperCase() + t.slice(1)
    }
    // Saída "02:00" depois de entrada "08:00" cai no dia seguinte
    const exitDay = (iso: string, inTime?: string | null, outTime?: string | null) =>
      inTime && outTime && outTime <= inTime ? format(addDays(parseISO(iso), 1), 'yyyy-MM-dd') : iso
    const continuous = mapped.startsPreviousEvening || mapped.period === 'FULL_DAY' || selectedDays.length === 1
    if (!continuous) {
      return { continuous: false as const, inTime: main?.checkIn ?? '—', outTime: main?.checkOut ?? '—' }
    }
    const inTime = mapped.startsPreviousEvening ? evening?.checkIn ?? '18:00' : main?.checkIn ?? '—'
    const outTime = main?.checkOut ?? '—'
    return {
      continuous: true as const,
      entry: `${dayLabel(selectedDays[0])}, às ${inTime}`,
      exit: `${dayLabel(exitDay(lastDay, main?.checkIn, main?.checkOut))}, às ${outTime}`,
    }
  })()

  const timesOf = (p: { checkIn: string | null; checkOut: string | null; period: SpacePeriod }) =>
    p.checkIn && p.checkOut ? `${p.checkIn}–${p.checkOut}` : PERIOD_HOURS[p.period]

  const scheduleBox = (
    <>
      {schedule?.continuous && (
        <div className="mt-1 grid grid-cols-2 gap-2 rounded-input bg-surface-alt p-3 text-sm">
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold text-content-muted">
              <LogIn className="h-3.5 w-3.5" aria-hidden /> Entrada
            </p>
            <p className="mt-0.5 font-semibold text-content">{schedule.entry}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold text-content-muted">
              <LogOut className="h-3.5 w-3.5" aria-hidden /> Saída
            </p>
            <p className="mt-0.5 font-semibold text-content">{schedule.exit}</p>
          </div>
        </div>
      )}
      {schedule && !schedule.continuous && (
        <p className="rounded-input bg-surface-alt p-3 text-sm text-content-muted">
          Em cada dia: entrada às <strong className="text-content">{schedule.inTime}</strong> e saída às{' '}
          <strong className="text-content">{schedule.outTime}</strong>. O espaço é devolvido ao fim de cada período.
        </p>
      )}
    </>
  )

  return (
    // No desktop o card é fixo (sticky) e cabe na tela: o conteúdo rola por dentro
    // e o rodapé com o total e o botão "Reservar" fica sempre visível.
    <div className="flex flex-col rounded-card border border-line bg-white lg:max-h-[calc(100vh-7.5rem)]">
      <div className="border-b border-line px-5 py-4">
        <p className="font-display text-2xl font-semibold">
          {breakdown ? formatBRL(breakdown.total) : formatBRL(periods[0]?.price ?? 0)}
          <span className="font-sans text-sm font-normal text-content-muted">
            {breakdown ? ' total' : ' / a partir de'}
          </span>
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
      <div className="space-y-4">
        <Select
          label="Tipo de evento"
          options={eventOptions.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))}
          value={eventType}
          onChange={(e) => setEventType(e.target.value as EventType)}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-content">
            {space.allowsMultiDay ? 'Datas' : 'Data'}
          </span>
          <button
            type="button"
            onClick={onRequestDate}
            aria-label="Selecionar datas no calendário"
            className="h-11 rounded-input border-[1.5px] border-line-strong px-3 text-left text-base text-content hover:border-primary"
          >
            {date ? (
              endDate && endDate !== date ? (
                <span className="text-sm">{formatLongDate(date)} → {formatLongDate(endDate)}</span>
              ) : (
                formatLongDate(date)
              )
            ) : (
              <span className="text-content-muted">Selecione no calendário</span>
            )}
          </button>
        </div>

        {/* Período único: o espaço só oferta um período — mostra uma linha, sem
            repetir seletor por dia. */}
        {selectedDays.length > 0 && periods.length === 1 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-content">Período</span>
            <div className="rounded-input border border-line bg-surface-alt px-3 py-2.5 text-sm text-content">
              {PERIOD_LABELS[periods[0].period]} <span className="text-content-muted">({timesOf(periods[0])})</span>
            </div>
            {selectedDays.some((iso) => freePeriodsForDay(iso).length === 0) && (
              <span className="rounded-input bg-error-soft px-3 py-2 text-xs text-error">
                Um ou mais dias selecionados já estão ocupados neste período.
              </span>
            )}
            {scheduleBox}
          </div>
        )}

        {/* Período por dia (só quando há mais de um período disponível) */}
        {selectedDays.length > 0 && periods.length > 1 && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-content">
              {selectedDays.length > 1 ? 'Período de cada dia' : 'Período'}
            </span>
            {selectedDays.map((iso) => {
              const free = freePeriodsForDay(iso)
              const value = periodOf(iso)
              return (
                <div key={iso} className="flex items-center gap-2">
                  {selectedDays.length > 1 && (
                    <span className="w-24 flex-shrink-0 text-xs text-content-muted">
                      {formatLongDate(iso).replace(/ de \d{4}$/, '')}
                    </span>
                  )}
                  {free.length > 0 ? (
                    <Select
                      className="flex-1"
                      options={free.map((p) => ({
                        value: p.period,
                        label: `${PERIOD_LABELS[p.period]} (${timesOf(p)})`,
                      }))}
                      value={value}
                      onChange={(e) => setDayPeriods((prev) => ({ ...prev, [iso]: e.target.value as SpacePeriod }))}
                    />
                  ) : (
                    <span className="flex-1 rounded-input bg-error-soft px-3 py-2 text-xs text-error">
                      Sem períodos livres neste dia
                    </span>
                  )}
                </div>
              )
            })}
            {scheduleBox}
            {space.allowsMultiDay && selectedDays.length > 1 && periods.some((p) => p.period === 'EVENING') && periods.some((p) => p.period === 'FULL_DAY') && (
              <p className="text-xs text-content-muted">
                Dica: escolha <strong>Noite</strong> no primeiro dia e <strong>Dia inteiro</strong> no
                dia seguinte para começar na noite anterior — os valores e horários se somam.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="guests-input" className="text-sm font-medium text-content">
            Convidados
          </label>
          <input
            id="guests-input"
            type="number"
            min={1}
            max={space.capacityStanding}
            required
            inputMode="numeric"
            aria-invalid={overCapacity}
            aria-describedby={overCapacity ? 'guests-error' : 'guests-hint'}
            placeholder={`Informe o nº de convidados (máx. ${space.capacityStanding})`}
            value={guests}
            onChange={(e) => setGuests(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-11 w-full rounded-input border-[1.5px] border-line-strong px-3 text-base focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
          />
          <span id="guests-hint" className="text-xs text-content-muted">
            Capacidade máxima deste espaço: {space.capacityStanding} convidados
          </span>
        </div>

        {/* Serviços adicionais opcionais */}
        {space.addons.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-content">Serviços adicionais</span>
            {space.addons.map((a) => {
              const line = a.pricingType === 'PER_GUEST' ? a.price * guestsNum : a.price
              return (
                <label
                  key={a.id}
                  htmlFor={`addon-${a.id}`}
                  className="flex items-start justify-between gap-3 rounded-input border border-line p-2.5 text-sm"
                >
                  <span className="flex items-start gap-2">
                    <input
                      id={`addon-${a.id}`}
                      type="checkbox"
                      aria-describedby={`addon-${a.id}-desc`}
                      className="mt-0.5 h-4 w-4 accent-primary"
                      checked={a.isMandatory || chosenAddons.includes(a.id)}
                      disabled={a.isMandatory}
                      onChange={(e) =>
                        setChosenAddons((prev) =>
                          e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id),
                        )
                      }
                    />
                    <span>
                      <span className="font-medium text-content">{a.name}</span>
                      <span id={`addon-${a.id}-desc`} className="block text-xs text-content-muted">
                        {formatBRL(a.price)} {ADDON_PRICING_LABELS[a.pricingType]}
                        {a.isMandatory ? ' · obrigatório' : ''}
                      </span>
                    </span>
                  </span>
                  <span className="whitespace-nowrap font-medium text-content" aria-hidden>
                    {formatBRL(line)}
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      {overCapacity && (
        <p
          id="guests-error"
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error"
        >
          <AlertTriangle className="h-4 w-4 flex-shrink-0" aria-hidden />
          Excede a capacidade de {space.capacityStanding} convidados.
        </p>
      )}

      {comboInvalid && (
        <p className="mt-3 flex items-start gap-2 rounded-input bg-accent-soft px-3 py-2 text-sm text-accent-strong">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span>
            Esses períodos não são contínuos (ex.: Tarde em um dia e Noite no outro). Use o mesmo
            período em todos os dias, ou <strong>Noite</strong> no primeiro dia seguido de{' '}
            <strong>Dia inteiro</strong> nos demais.
          </span>
        </p>
      )}

      {breakdown && (
        <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          {mapped?.startsPreviousEvening && date && (
            <Row
              label={`Noite (${formatLongDate(selectedDays[0])})`}
              value={formatBRL(breakdown.previousEveningBase ?? 0)}
            />
          )}
          <Row
            label={
              mapped && mapped.endDate
                ? `${PERIOD_LABELS[mapped.period]} (${datesInRange(mapped.date, mapped.endDate).length} dias)`
                : PERIOD_LABELS[mapped?.period ?? 'FULL_DAY']
            }
            value={formatBRL(breakdown.base)}
          />
          {breakdown.weekendAdjustment > 0 && (
            <Row label="Acréscimo de fim de semana" value={formatBRL(breakdown.weekendAdjustment)} />
          )}
          <Row label="Taxa de limpeza" value={formatBRL(breakdown.cleaningFee)} />
          {resolvedAddons.map((a) => (
            <Row key={a.addonId} label={a.name} value={formatBRL(a.price * a.quantity)} />
          ))}
          <div className="flex items-center justify-between border-t border-line pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{formatBRL(breakdown.total)}</span>
          </div>
          <p className="text-xs text-content-muted">
            + caução de {formatBRL(space.depositAmount)} (pré-autorizada, liberada após o evento)
          </p>
        </div>
      )}

      </div>

      <div className="border-t border-line px-5 py-4">
        <Button
          fullWidth
          size="lg"
          onClick={reserve}
          disabled={overCapacity || guestsMissing || comboInvalid || !mapped}
        >
          Reservar agora
        </Button>
        <p className="mt-2 text-center text-xs text-content-muted">
          {!date
            ? 'Escolha a data no calendário.'
            : guestsMissing
              ? 'Informe a quantidade de convidados para reservar.'
              : 'Você ainda não será cobrado.'}
        </p>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-content-muted">
      <span>{label}</span>
      <span className="text-content">{value}</span>
    </div>
  )
}
