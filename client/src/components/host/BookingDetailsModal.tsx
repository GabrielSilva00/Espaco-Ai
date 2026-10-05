import { CalendarDays, Clock, CreditCard, Mail, Phone, PartyPopper, Receipt, User, Users } from 'lucide-react'
import { Avatar, Badge, Modal, SummaryRow } from '@/components/ui'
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
  /** Espaço completo (opcional) — usado para exibir os horários de entrada/saída. */
  space?: Space
  /** Nome do cliente da plataforma (reservas não manuais); manuais usam booking.clientName. */
  clientName?: string
}

const statusTone: Record<Booking['status'], 'success' | 'warning' | 'error' | 'neutral'> = {
  CONFIRMED: 'success',
  PENDING: 'warning',
  CANCELLED: 'error',
  COMPLETED: 'neutral',
}

/**
 * Detalhes completos de uma reserva: resumo em destaque (data, horário, convidados,
 * evento), cliente com contato, pagamento (aluguéis manuais) e composição do valor.
 * Reutilizada no calendário, no painel do anfitrião e em "Minhas reservas".
 */
export function BookingDetailsModal({ open, onClose, booking, spaceName, space, clientName }: BookingDetailsModalProps) {
  const name = spaceName ?? space?.name
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={booking?.numero != null ? `Reserva #${booking.numero}` : 'Detalhes da reserva'}
      description={name}
      className="max-w-xl"
    >
      {booking && (
        <div className="space-y-6">
          {/* Situação + valor */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone[booking.status] ?? 'neutral'}>{BOOKING_STATUS_LABELS[booking.status]}</Badge>
              {booking.isManual && <Badge tone="dark">Aluguel manual</Badge>}
            </div>
            <p className="text-right">
              <span className="block font-display text-2xl font-semibold leading-none">{formatBRL(booking.totalPrice)}</span>
              <span className="text-xs text-content-muted">valor total</span>
            </p>
          </div>

          {/* Fatos principais em blocos */}
          <dl className="grid grid-cols-2 gap-2">
            <Fact icon={CalendarDays} label="Data" value={dateLabel(booking)} wide={!!booking.endDate && booking.endDate !== booking.date} />
            <Fact icon={Clock} label="Período" value={periodLabel(booking)} sub={space ? timeLabel(booking, space) : undefined} />
            <Fact icon={Users} label="Convidados" value={`${booking.guestsCount} pessoas`} />
            <Fact icon={PartyPopper} label="Evento" value={EVENT_TYPE_LABELS[booking.eventType]} />
          </dl>

          {/* Cliente */}
          <Section icon={User} title="Cliente">
            <ClientBlock booking={booking} clientName={clientName} />
          </Section>

          {booking.isManual && (
            <Section icon={CreditCard} title="Pagamento">
              <div className="space-y-2.5">
                <SummaryRow label="Forma" value={booking.paymentMethod ? PAYMENT_METHOD_LABELS[booking.paymentMethod] : '—'} />
                <SummaryRow
                  label="Situação"
                  value={
                    <span className={booking.isPaid ? 'font-semibold text-success' : 'font-semibold text-error'}>
                      {MANUAL_PAYMENT_LABELS[manualPaymentDisplay(booking)]}
                    </span>
                  }
                />
              </div>
            </Section>
          )}

          <Section icon={Receipt} title="Valores">
            <div className="space-y-2.5">
              {!booking.isManual && (
                <>
                  {(booking.breakdown.previousEveningBase ?? 0) > 0 && (
                    <SummaryRow label="Noite anterior" value={formatBRL(booking.breakdown.previousEveningBase ?? 0)} />
                  )}
                  <SummaryRow label="Locação" value={formatBRL(booking.breakdown.base)} />
                  {booking.breakdown.weekendAdjustment > 0 && (
                    <SummaryRow label="Ajuste de fim de semana" value={formatBRL(booking.breakdown.weekendAdjustment)} />
                  )}
                  {booking.breakdown.cleaningFee > 0 && <SummaryRow label="Limpeza" value={formatBRL(booking.breakdown.cleaningFee)} />}
                  {booking.breakdown.addonsTotal > 0 && <SummaryRow label="Adicionais" value={formatBRL(booking.breakdown.addonsTotal)} />}
                </>
              )}
              <SummaryRow strong label="Total" value={formatBRL(booking.totalPrice)} />
              {!!space?.depositAmount && (
                <p className="text-xs text-content-muted">
                  + caução de {formatBRL(space.depositAmount)} (pré-autorizada, liberada após o evento)
                </p>
              )}
            </div>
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

/** "Entrada 08:00 · Saída 02:00", derivado dos horários do período no espaço. */
function timeLabel(b: Booking, space: Space): string | undefined {
  const main = space.pricing.find((p) => p.period === b.period)
  const evening = space.pricing.find((p) => p.period === 'EVENING')
  if (!main?.checkIn && !main?.checkOut) return undefined
  const checkIn = b.startsPreviousEvening ? `${evening?.checkIn ?? main?.checkIn ?? '—'} (véspera)` : main?.checkIn ?? '—'
  return `Entrada ${checkIn} · Saída ${main?.checkOut ?? '—'}`
}

function ClientBlock({ booking, clientName }: { booking: Booking; clientName?: string }) {
  const name = (booking.isManual ? booking.clientName : clientName) || 'Cliente'
  const phone = booking.isManual ? booking.clientPhone : null
  const email = booking.isManual ? booking.clientEmail : null
  return (
    <div className="flex items-start gap-3">
      <Avatar name={name} size="md" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{name}</p>
        {booking.isManual && booking.clientCpf && <p className="text-sm text-content-muted">CPF {booking.clientCpf}</p>}
        {(phone || email) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {phone && (
              <a
                href={`tel:${phone.replace(/\D/g, '')}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-sm font-semibold transition-colors duration-fast hover:bg-line"
              >
                <Phone className="h-4 w-4" aria-hidden /> {phone}
              </a>
            )}
            {email && (
              <a
                href={`mailto:${email}`}
                className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-sm font-semibold transition-colors duration-fast hover:bg-line"
              >
                <Mail className="h-4 w-4 flex-shrink-0" aria-hidden /> <span className="truncate">{email}</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Fact({
  icon: Icon,
  label,
  value,
  sub,
  wide,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  sub?: string
  wide?: boolean
}) {
  return (
    <div className={`rounded-input bg-surface-alt p-3 ${wide ? 'col-span-2' : ''}`}>
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-content-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
      </dt>
      <dd className="mt-1 font-semibold leading-snug">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-content-muted">{sub}</dd>}
    </div>
  )
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="border-t border-line pt-5">
      <h3 className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold tracking-normal text-content-muted">
        <Icon className="h-4 w-4" aria-hidden /> {title}
      </h3>
      {children}
    </section>
  )
}
