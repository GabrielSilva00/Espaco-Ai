import { Link } from 'react-router-dom'
import { CalendarDays, Users } from 'lucide-react'
import type { Booking, Space } from '@/types'
import { Button, Img, LinkButton } from '@/components/ui'
import { BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES, EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { formatBRL, formatLongDate } from '@/utils/format'

export function BookingCard({
  booking,
  space,
  onDetails,
  onCancel,
  onPay,
}: {
  booking: Booking
  space: Space
  onDetails?: () => void
  onCancel?: () => void
  /** Ação de pagamento (só faz sentido em reservas pendentes). */
  onPay?: () => void
}) {
  const cancelable = booking.status === 'PENDING' || booking.status === 'CONFIRMED'
  const payable = booking.status === 'PENDING' && !!onPay
  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-white p-4 sm:flex-row">
      <Link to={`/espaco/${space.slug ?? space.id}`} className="block sm:w-40 sm:flex-shrink-0">
        <Img
          src={space.photos[0]?.url}
          alt={space.name}
          fallbackSeed={space.id}
          className="aspect-[16/10] w-full rounded-input sm:h-full"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <Link to={`/espaco/${space.slug ?? space.id}`} className="font-display text-lg hover:text-accent">
              {space.name}
            </Link>
            <p className="text-sm text-content-muted">{EVENT_TYPE_LABELS[booking.eventType]}</p>
          </div>
          <span className={`rounded-badge px-2 py-0.5 text-xs font-medium ${BOOKING_STATUS_STYLES[booking.status]}`}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-content-muted">
          <span className="flex items-center gap-1">
            <CalendarDays className="h-4 w-4" /> {formatLongDate(booking.date)} · {PERIOD_LABELS[booking.period]}
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-4 w-4" /> {booking.guestsCount} convidados
          </span>
        </div>

        <p className="mt-1 text-xs text-content-muted">
          Reserva feita em {formatLongDate(booking.createdAt)}
        </p>

        <div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-display text-lg font-semibold">{formatBRL(booking.totalPrice)}</span>
          <div className="flex flex-wrap gap-2">
            {payable && (
              <Button size="sm" onClick={onPay}>Pagar agora</Button>
            )}
            {onDetails && (
              <Button variant="secondary" size="sm" onClick={onDetails}>Detalhes</Button>
            )}
            {booking.contractId && (
              <LinkButton
                to={`/contrato/${booking.contractId}`}
                state={{ from: '/minhas-reservas', label: 'Minhas reservas' }}
                variant="secondary"
                size="sm"
              >
                Ver contrato
              </LinkButton>
            )}
            {booking.status === 'COMPLETED' && (
              <Button size="sm">Avaliar</Button>
            )}
            {cancelable && onCancel && (
              <Button variant="ghost" size="sm" className="text-error" onClick={onCancel}>
                Cancelar
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
