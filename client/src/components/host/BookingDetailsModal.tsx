import { Badge, Modal } from '@/components/ui'
import type { Booking } from '@/types'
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
  /** Nome do cliente da plataforma (reservas não manuais); manuais usam booking.clientName. */
  clientName?: string
}

/**
 * Janela com os detalhes completos de uma reserva — cliente, evento, pagamento
 * (em aluguéis manuais) e composição de preço. Reutilizada no calendário e no painel.
 */
export function BookingDetailsModal({ open, onClose, booking, spaceName, clientName }: BookingDetailsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Detalhes da reserva">
      {booking && (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={booking.status === 'CONFIRMED' ? 'success' : 'neutral'}>
              {BOOKING_STATUS_LABELS[booking.status]}
            </Badge>
            {booking.isManual && <Badge tone="success">Aluguel manual</Badge>}
          </div>

          {booking.isManual && (
            <p className="text-xs text-content-muted">
              Situação de pagamento:{' '}
              <span className="font-medium text-content">
                {MANUAL_PAYMENT_LABELS[manualPaymentDisplay(booking)]}
              </span>
            </p>
          )}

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
            {spaceName && <Row label="Espaço" value={spaceName} />}
            <Row label="Evento" value={EVENT_TYPE_LABELS[booking.eventType]} />
            <Row label="Data" value={formatLongDate(booking.date)} />
            <Row label="Período" value={PERIOD_LABELS[booking.period]} />
            <Row label="Convidados" value={String(booking.guestsCount)} />
          </Section>

          {booking.isManual && (
            <Section title="Pagamento">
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
                {booking.breakdown.serviceFee > 0 && (
                  <Row label="Taxa de serviço" value={formatBRL(booking.breakdown.serviceFee)} />
                )}
              </>
            )}
            <Row label="Total" value={formatBRL(booking.totalPrice)} strong />
          </Section>
        </div>
      )}
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-content-muted">{title}</p>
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
