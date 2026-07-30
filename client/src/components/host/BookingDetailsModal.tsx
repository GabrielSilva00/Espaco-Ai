import { CalendarDays, Clock, CreditCard, Users } from 'lucide-react'
import { Badge, Modal } from '@/components/ui'
import type { Booking, Space } from '@/types'
import {
  BOOKING_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  MANUAL_PAYMENT_LABELS,
  PAYMENT_METHOD_LABELS,
  PERIOD_LABELS,
  manualPaymentDisplay,
} from '@/utils/constants'
import { formatBRL, formatLongDate } from '@/utils/format'

interface BookingDetailsModalProps {
  open: boolean
  onClose: () => void
  booking: Booking | null
  /** Nome do espaço da reserva (resolvido pelo chamador). */
  spaceName?: string
  /** Espaço completo (opcional) — usado para exibir os horários de check-in/out. */
  space?: Space
  /** Nome do cliente da plataforma (reservas não manuais); manuais usam booking.clientName. */
  clientName?: string
}

const statusTone: Record<Booking['status'], 'success' | 'neutral' | 'error'> = {
  CONFIRMED: 'success',
  PENDING: 'neutral',
  CANCELLED: 'error',
  COMPLETED: 'success',
}

/**
 * Janela com os detalhes completos de uma reserva — cliente, evento, pagamento
 * (em aluguéis manuais) e composição de preço. Reutilizada no calendário e no painel.
 */
export function BookingDetailsModal({ open, onClose, booking, spaceName, space, clientName }: BookingDetailsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Detalhes da reserva">
      {booking && (
        <div className="space-y-5 text-sm">
          {/* Cabeçalho com status */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Número sequencial (migration 0046): é por ele que cliente e
                anfitrião se referem à reserva — o id interno é um UUID. */}
            {booking.numero != null && (
              <span className="font-mono text-sm font-semibold text-content-muted">
                #{booking.numero}
              </span>
            )}
            <Badge tone={statusTone[booking.status] ?? 'neutral'}>
              {BOOKING_STATUS_LABELS[booking.status]}
            </Badge>
            {booking.isManual && <Badge tone="dark">Aluguel manual</Badge>}
            {booking.isManual && (
              <span className={`text-xs font-medium ${booking.isPaid ? 'text-success' : 'text-content-muted'}`}>
                {MANUAL_PAYMENT_LABELS[manualPaymentDisplay(booking)]}
              </span>
            )}
          </div>

          {/* Resumo em destaque */}
          <div className="rounded-card border border-line bg-surface-alt/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {(spaceName || space?.name) && (
                  <p className="truncate font-display text-lg text-content">{spaceName ?? space?.name}</p>
                )}
                <p className="text-xs text-content-muted">{EVENT_TYPE_LABELS[booking.eventType]}</p>
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="font-display text-xl font-semibold text-content">{formatBRL(booking.totalPrice)}</p>
                <p className="text-xs text-content-muted">total</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-content-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" /> {dateLabel(booking)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> {periodLabel(booking)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" /> {booking.guestsCount} convidados
              </span>
            </div>
            {space && <TimeHint booking={booking} space={space} />}
          </div>

          <Section title="Cliente">
            <Row label="Nome" value={(booking.isManual ? booking.clientName : clientName) || '—'} />
            {booking.isManual && (
              <>
                <Row label="CPF" value={booking.clientCpf || '—'} />
                <Row label="Telefone" value={booking.clientPhone || '—'} />
                <Row label="E-mail" value={booking.clientEmail || '—'} />
              </>
            )}
          </Section>

          <Section title="Reserva">
            <Row label="Evento" value={EVENT_TYPE_LABELS[booking.eventType]} />
            <Row label="Data" value={dateLabel(booking)} />
            <Row label="Período" value={periodLabel(booking)} />
            <Row label="Convidados" value={String(booking.guestsCount)} />
          </Section>

          {booking.isManual && (
            <Section title="Pagamento" icon={<CreditCard className="h-3.5 w-3.5" />}>
              <Row label="Forma" value={booking.paymentMethod ? PAYMENT_METHOD_LABELS[booking.paymentMethod] : '—'} />
              <Row
                label="Situação"
                value={MANUAL_PAYMENT_LABELS[manualPaymentDisplay(booking)]}
                tone={booking.isPaid ? 'text-success' : 'text-error'}
              />
            </Section>
          )}

          <Section title="Valores">
            {!booking.isManual && (
              <>
                {(booking.breakdown.previousEveningBase ?? 0) > 0 && (
                  <Row label="Noite anterior" value={formatBRL(booking.breakdown.previousEveningBase ?? 0)} />
                )}
                <Row label="Base" value={formatBRL(booking.breakdown.base)} />
                {booking.breakdown.weekendAdjustment > 0 && (
                  <Row label="Ajuste fim de semana" value={formatBRL(booking.breakdown.weekendAdjustment)} />
                )}
                {booking.breakdown.cleaningFee > 0 && (
                  <Row label="Taxa de limpeza" value={formatBRL(booking.breakdown.cleaningFee)} />
                )}
                {booking.breakdown.addonsTotal > 0 && (
                  <Row label="Adicionais" value={formatBRL(booking.breakdown.addonsTotal)} />
                )}
              </>
            )}
            <Row label="Total" value={formatBRL(booking.totalPrice)} strong />
            {!!space?.depositAmount && (
              <p className="pt-1 text-xs text-content-muted">
                + caução de {formatBRL(space.depositAmount)} (pré-autorizada, liberada após o evento)
              </p>
            )}
          </Section>
        </div>
      )}
    </Modal>
  )
}

function dateLabel(b: Booking): string {
  return b.endDate && b.endDate !== b.date
    ? `${formatLongDate(b.date)} → ${formatLongDate(b.endDate)}`
    : formatLongDate(b.date)
}

function periodLabel(b: Booking): string {
  return b.startsPreviousEvening ? `${PERIOD_LABELS[b.period]} + noite anterior` : PERIOD_LABELS[b.period]
}

/** Linha de horários derivada do período reservado no espaço. */
function TimeHint({ booking, space }: { booking: Booking; space: Space }) {
  const main = space.pricing.find((p) => p.period === booking.period)
  const evening = space.pricing.find((p) => p.period === 'EVENING')
  if (!main?.checkIn && !main?.checkOut) return null
  const checkIn = booking.startsPreviousEvening
    ? `${evening?.checkIn ?? main?.checkIn ?? '—'} (noite anterior)`
    : main?.checkIn ?? '—'
  return (
    <p className="mt-2 border-t border-line pt-2 text-xs text-content-muted">
      Check-in <span className="font-medium text-content">{checkIn}</span> · Check-out{' '}
      <span className="font-medium text-content">{main?.checkOut ?? '—'}</span>
    </p>
  )
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-content-muted">
        {icon}
        {title}
      </p>
      <dl className="space-y-1.5">{children}</dl>
    </div>
  )
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-content-muted">{label}</dt>
      <dd className={`text-right ${strong ? 'font-semibold' : 'font-medium'} ${tone ?? 'text-content'}`}>{value}</dd>
    </div>
  )
}
