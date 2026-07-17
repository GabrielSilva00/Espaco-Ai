import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import type { EventType, Space, SpacePeriod } from '@/types'
import type { SpaceOccupancy } from '@/services/api'
import { Button, Checkbox, Select } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useBookingStore } from '@/stores/bookingStore'
import {
  availablePeriods,
  computeRangeBreakdown,
  datesInRange,
  periodsConflict,
  previousDay,
} from '@/utils/pricing'
import { formatBRL, formatLongDate } from '@/utils/format'
import { EVENT_TYPE_LABELS, PERIOD_HOURS, PERIOD_LABELS } from '@/utils/constants'

interface PriceCalculatorProps {
  space: Space
  date: string | null
  endDate?: string | null
  /** Ocupação por dia+período (para validar a véspera do combo noite anterior). */
  occupancy?: SpaceOccupancy[]
  onRequestDate?: () => void
  /** Notifica o pai quando o período muda (colore o calendário por período). */
  onPeriodChange?: (period: SpacePeriod) => void
}

const ALL_EVENT_TYPES = Object.keys(EVENT_TYPE_LABELS) as EventType[]

export function PriceCalculator({
  space,
  date,
  endDate,
  occupancy,
  onRequestDate,
  onPeriodChange,
}: PriceCalculatorProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const setDraft = useBookingStore((s) => s.setDraft)

  // Só períodos com valor preenchido e compatíveis com o modo de aluguel
  const periods = availablePeriods(space)
  const [period, setPeriod] = useState<SpacePeriod>(periods[0]?.period ?? 'EVENING')
  // Espaço "Qualquer" aceita todos os tipos de evento
  const eventOptions = space.eventTypes.includes('ANY')
    ? ALL_EVENT_TYPES.filter((t) => t !== 'ANY')
    : space.eventTypes
  const [eventType, setEventType] = useState<EventType>(eventOptions[0])
  const [guests, setGuests] = useState<number | ''>('')
  const [prevEvening, setPrevEvening] = useState(false)

  const selected = periods.find((p) => p.period === period)
  const evening = space.pricing.find((p) => p.period === 'EVENING' && p.price > 0)
  const fullDay = space.pricing.find((p) => p.period === 'FULL_DAY')

  // A véspera precisa estar livre no período Noite para oferecer o combo
  const prevEveningFree = useMemo(() => {
    if (!date || !evening) return false
    const prev = previousDay(date)
    return !(occupancy ?? []).some((o) => o.date === prev && periodsConflict(o.period, 'EVENING'))
  }, [date, evening, occupancy])

  const offerPrevEvening = period === 'FULL_DAY' && !!evening && !!date
  const startsPreviousEvening = offerPrevEvening && prevEvening && prevEveningFree

  const breakdown = useMemo(
    () => computeRangeBreakdown({ space, period, date, endDate, startsPreviousEvening }),
    [space, period, date, endDate, startsPreviousEvening],
  )
  const dayCount = date ? datesInRange(date, endDate).length : 0

  const overCapacity = guests !== '' && guests > space.capacityStanding
  const guestsMissing = guests === '' || guests < 1

  const reserve = () => {
    if (!date || guestsMissing || overCapacity) {
      if (!date) onRequestDate?.()
      return
    }
    setDraft({
      space,
      eventType,
      date,
      endDate,
      period,
      startsPreviousEvening,
      guestsCount: guests as number,
    })
    navigate(isAuthenticated ? '/checkout' : '/entrar', {
      state: isAuthenticated ? undefined : { from: { pathname: '/checkout' } },
    })
  }

  const periodPrice = selected?.price ?? 0
  const timesOf = (p?: { checkIn: string | null; checkOut: string | null; period: SpacePeriod }) =>
    p?.checkIn && p?.checkOut ? `${p.checkIn}–${p.checkOut}` : p ? PERIOD_HOURS[p.period] : ''

  return (
    <div className="rounded-card border border-line bg-white p-5">
      <p className="font-display text-2xl">
        {formatBRL(periodPrice)}
        <span className="text-sm font-sans text-content-muted"> / {PERIOD_LABELS[period].toLowerCase()}</span>
      </p>

      <div className="mt-4 space-y-3">
        <Select
          label="Tipo de evento"
          options={eventOptions.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))}
          value={eventType}
          onChange={(e) => setEventType(e.target.value as EventType)}
        />
        <Select
          label="Período"
          options={periods.map((p) => ({
            value: p.period,
            label: `${PERIOD_LABELS[p.period]} (${timesOf(p)})`,
          }))}
          value={period}
          onChange={(e) => {
            const next = e.target.value as SpacePeriod
            setPeriod(next)
            setPrevEvening(false)
            onPeriodChange?.(next)
          }}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-content">Data</span>
          <button
            type="button"
            onClick={onRequestDate}
            className="h-11 rounded-input border border-line px-3 text-left text-base text-content hover:border-primary"
          >
            {date ? (
              endDate && endDate !== date ? (
                <span className="text-sm">{formatLongDate(date)} → {formatLongDate(endDate)}</span>
              ) : (
                formatLongDate(date)
              )
            ) : (
              <span className="text-content-muted/70">Selecione no calendário</span>
            )}
          </button>
        </div>

        {offerPrevEvening && (
          <div className="rounded-input border border-line p-3">
            <Checkbox
              checked={prevEvening && prevEveningFree}
              disabled={!prevEveningFree}
              onChange={(e) => setPrevEvening(e.target.checked)}
              label={
                <span>
                  <span className="font-medium">Iniciar na noite anterior</span>
                  <span className="mt-0.5 block text-xs text-content-muted">
                    {prevEveningFree
                      ? `Soma a Noite de ${formatLongDate(previousDay(date))} (${formatBRL(evening?.price ?? 0)}): check-in às ${evening?.checkIn ?? '18:00'} da véspera e check-out às ${fullDay?.checkOut ?? '—'} do último dia.`
                      : 'A noite anterior a esta data não está disponível.'}
                  </span>
                </span>
              }
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-content">Convidados</span>
          <input
            type="number"
            min={1}
            max={space.capacityStanding}
            required
            placeholder={`Informe o nº de convidados (máx. ${space.capacityStanding})`}
            value={guests}
            onChange={(e) => setGuests(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-11 w-full rounded-input border border-line px-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          <span className="text-xs text-content-muted">
            Capacidade máxima deste espaço: {space.capacityStanding} convidados
          </span>
        </div>
      </div>

      {overCapacity && (
        <p className="mt-3 flex items-center gap-2 rounded-input bg-error/10 px-3 py-2 text-sm text-error">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          Excede a capacidade de {space.capacityStanding} convidados.
        </p>
      )}

      <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
        <Row
          label={dayCount > 1 ? `${PERIOD_LABELS[period]} × ${dayCount} dias` : PERIOD_LABELS[period]}
          value={formatBRL(breakdown.base)}
        />
        {(breakdown.previousEveningBase ?? 0) > 0 && date && (
          <Row
            label={`Noite anterior (${formatLongDate(previousDay(date))})`}
            value={formatBRL(breakdown.previousEveningBase ?? 0)}
          />
        )}
        {breakdown.weekendAdjustment > 0 && (
          <Row label="Acréscimo de fim de semana" value={formatBRL(breakdown.weekendAdjustment)} />
        )}
        <Row label="Taxa de limpeza" value={formatBRL(breakdown.cleaningFee)} />
        <Row label="Taxa de serviço EspaçoAI" value={formatBRL(breakdown.serviceFee)} />
        <div className="flex items-center justify-between border-t border-line pt-2 text-base font-semibold">
          <span>Total</span>
          <span>{formatBRL(breakdown.total)}</span>
        </div>
        <p className="text-xs text-content-muted">
          + caução de {formatBRL(space.depositAmount)} (pré-autorizada, liberada após o evento)
        </p>
      </div>

      {/* Horários do aluguel (por período; considera a noite anterior) */}
      {date && selected && (
        <div className="mt-3 rounded-input bg-surface-alt p-3 text-xs text-content-muted">
          <p className="mb-1 text-sm font-medium text-content">Horários do seu aluguel</p>
          {startsPreviousEvening ? (
            <p>
              Check-in: <span className="font-medium text-content">{evening?.checkIn ?? '18:00'}</span> de{' '}
              {formatLongDate(previousDay(date))} (noite anterior)
            </p>
          ) : (
            <p>
              Check-in: <span className="font-medium text-content">{selected.checkIn ?? '—'}</span>
              {dayCount > 1 ? ` no primeiro dia (${formatLongDate(date)})` : ''}
            </p>
          )}
          <p>
            Check-out: <span className="font-medium text-content">{selected.checkOut ?? '—'}</span>
            {dayCount > 1 && endDate ? ` no último dia (${formatLongDate(endDate)})` : ''}
          </p>
          {dayCount > 1 && <p className="mt-1 italic">Dias intermediários: uso integral do espaço.</p>}
        </div>
      )}

      <Button fullWidth size="lg" className="mt-4" onClick={reserve} disabled={overCapacity || guestsMissing}>
        Reservar agora
      </Button>
      {guestsMissing && (
        <p className="mt-2 text-center text-xs text-content-muted">Informe a quantidade de convidados para reservar.</p>
      )}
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
