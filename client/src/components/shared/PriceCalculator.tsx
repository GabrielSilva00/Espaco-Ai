import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import type { EventType, Space, SpacePeriod } from '@/types'
import { Button, Select } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useBookingStore } from '@/stores/bookingStore'
import { computeRangeBreakdown, datesInRange } from '@/utils/pricing'
import { formatBRL, formatLongDate } from '@/utils/format'
import { EVENT_TYPE_LABELS, PERIOD_HOURS, PERIOD_LABELS } from '@/utils/constants'

interface PriceCalculatorProps {
  space: Space
  date: string | null
  endDate?: string | null
  onRequestDate?: () => void
}

export function PriceCalculator({ space, date, endDate, onRequestDate }: PriceCalculatorProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const setDraft = useBookingStore((s) => s.setDraft)

  const rentalMode = space.rentalMode ?? 'BOTH'
  const periods = space.pricing.filter((p) => {
    if (p.period === 'HOURLY') return false
    if (rentalMode === 'FULL_DAY') return p.period === 'FULL_DAY'
    if (rentalMode === 'PERIOD') return p.period !== 'FULL_DAY'
    return true // BOTH
  })
  const [period, setPeriod] = useState<SpacePeriod>(periods[0]?.period ?? 'EVENING')
  const [eventType, setEventType] = useState<EventType>(space.eventTypes[0])
  const [guests, setGuests] = useState<number | ''>('')

  const breakdown = useMemo(
    () => computeRangeBreakdown({ space, period, date, endDate }),
    [space, period, date, endDate],
  )
  const dayCount = date ? datesInRange(date, endDate).length : 0

  const overCapacity = guests !== '' && guests > space.capacityStanding
  const guestsMissing = guests === '' || guests < 1

  const reserve = () => {
    if (!date || guestsMissing || overCapacity) {
      if (!date) onRequestDate?.()
      return
    }
    setDraft({ space, eventType, date, endDate, period, guestsCount: guests as number })
    navigate(isAuthenticated ? '/checkout' : '/entrar', {
      state: isAuthenticated ? undefined : { from: { pathname: '/checkout' } },
    })
  }

  const periodPrice = periods.find((p) => p.period === period)?.price ?? 0

  return (
    <div className="rounded-card border border-line bg-white p-5">
      <p className="font-display text-2xl">
        {formatBRL(periodPrice)}
        <span className="text-sm font-sans text-content-muted"> / {PERIOD_LABELS[period].toLowerCase()}</span>
      </p>

      <div className="mt-4 space-y-3">
        <Select
          label="Tipo de evento"
          options={space.eventTypes.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))}
          value={eventType}
          onChange={(e) => setEventType(e.target.value as EventType)}
        />
        <Select
          label="Período"
          options={periods.map((p) => ({
            value: p.period,
            label: `${PERIOD_LABELS[p.period]} (${PERIOD_HOURS[p.period]})`,
          }))}
          value={period}
          onChange={(e) => setPeriod(e.target.value as SpacePeriod)}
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

      {/* Info de check-in/out para múltiplos dias */}
      {dayCount > 1 && (space.checkInTime || space.checkOutTime) && (
        <div className="mt-3 rounded-input bg-surface-alt p-3 text-xs text-content-muted">
          <p className="font-medium text-content text-sm mb-1">Horários do seu aluguel</p>
          {space.checkInTime && (
            <p>Entrada no primeiro dia ({date ? formatLongDate(date) : '—'}): <span className="font-medium text-content">{space.checkInTime}</span></p>
          )}
          {space.checkOutTime && endDate && (
            <p>Saída no último dia ({formatLongDate(endDate)}): <span className="font-medium text-content">{space.checkOutTime}</span></p>
          )}
          <p className="mt-1 italic">Dias intermediários: uso integral do espaço.</p>
        </div>
      )}

      {/* Info de check-in/out para dia único */}
      {dayCount === 1 && (space.checkInTime || space.checkOutTime) && (
        <div className="mt-3 flex gap-3 text-xs text-content-muted">
          {space.checkInTime && <span>Check-in: <span className="font-medium text-content">{space.checkInTime}</span></span>}
          {space.checkOutTime && <span>Check-out: <span className="font-medium text-content">{space.checkOutTime}</span></span>}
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
