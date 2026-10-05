import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { CalendarX, MessageCircle } from 'lucide-react'
import { Alert, ErrorState, Img, LinkButton, PageHeader, Skeleton, Stepper, SummaryRow } from '@/components/ui'
import { EmptyState } from '@/components/shared/EmptyState'
import { PriceSummary } from '@/components/shared/PriceSummary'
import { BookingPayment } from '@/components/shared/BookingPayment'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { getCheckoutPublicKey } from '@/lib/payments'
import { formatLongDate } from '@/utils/format'
import { datesInRange } from '@/utils/pricing'
import { PERIOD_LABELS } from '@/utils/constants'

/**
 * Retoma o pagamento de uma reserva PENDENTE já existente (a partir de "Minhas
 * reservas"). Diferente do Checkout, não cria uma nova reserva — reaproveita o
 * mesmo componente de pagamento embutido sobre o booking existente.
 */
export default function BookingPaymentPage() {
  const { bookingId = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const { data, loading, error, reload } = useAsync(async () => {
    const booking = await api.bookings.getById(bookingId)
    if (!booking) return { booking: null, space: null, publicKey: null }
    const [space, publicKey] = await Promise.all([
      api.spaces.getById(booking.spaceId),
      getCheckoutPublicKey(bookingId).catch(() => null),
    ])
    return { booking, space, publicKey }
  }, [bookingId])

  if (loading) {
    return (
      <div className="container-page max-w-xl py-10">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    )
  }

  if (error) return <ErrorState onRetry={reload} className="container-page py-24" />

  const booking = data?.booking ?? null
  if (!booking) {
    return (
      <EmptyState
        icon={CalendarX}
        title="Reserva não encontrada"
        description="Ela pode ter sido cancelada ou o link está incorreto."
        className="py-24"
        action={<LinkButton to="/minhas-reservas">Ver minhas reservas</LinkButton>}
      />
    )
  }

  // Só o dono paga; e apenas reservas pendentes.
  if (user && booking.clientId !== user.id) return <Navigate to="/minhas-reservas" replace />
  if (booking.status !== 'PENDING') return <Navigate to={`/confirmacao/${booking.id}`} replace />

  const space = data?.space ?? null
  const publicKey = data?.publicKey ?? null

  return (
    <div className="container-page py-6 sm:py-8">
      <PageHeader
        title="Pagar reserva"
        back={{ to: '/minhas-reservas', label: 'Minhas reservas' }}
        actions={<Stepper steps={['Revisão', 'Pagamento', 'Confirmação']} current={1} />}
      />

      <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:gap-12">
        <div className="min-w-0 flex-1">
          {publicKey ? (
            <BookingPayment
              bookingId={booking.id}
              amount={booking.totalPrice}
              publicKey={publicKey}
              payerEmail={user?.email ?? ''}
              onApproved={() => navigate(`/confirmacao/${booking.id}`)}
            />
          ) : (
            <Alert
              tone="warning"
              title="Pagamento online indisponível"
              action={
                <LinkButton to="/mensagens" variant="secondary" size="sm">
                  <MessageCircle className="h-4 w-4" aria-hidden /> Mensagens
                </LinkButton>
              }
            >
              Fale com o anfitrião pelo chat para combinar o pagamento desta reserva.
            </Alert>
          )}
        </div>

        {space && (
          <aside className="lg:w-[380px] lg:flex-shrink-0" aria-label="Resumo da reserva">
            <div className="overflow-hidden rounded-card border border-line bg-white lg:sticky lg:top-24">
              <div className="flex gap-4 border-b border-line p-5">
                <Img src={space.photos[0]?.url} alt="" fallbackSeed={space.id} className="h-20 w-24 flex-shrink-0 rounded-input" />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold leading-snug">{space.name}</h2>
                  <p className="text-sm text-content-muted">
                    {space.city}, {space.state}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 border-b border-line p-5">
                <SummaryRow
                  label="Data"
                  value={
                    booking.endDate && booking.endDate !== booking.date
                      ? `${formatLongDate(booking.date)} → ${formatLongDate(booking.endDate)}`
                      : formatLongDate(booking.date)
                  }
                />
                <SummaryRow label="Período" value={PERIOD_LABELS[booking.period]} />
                <SummaryRow label="Convidados" value={String(booking.guestsCount)} />
              </div>
              <div className="p-5">
                <PriceSummary
                  breakdown={{ ...booking.breakdown, total: booking.totalPrice }}
                  addons={booking.addons ?? []}
                  dayCount={datesInRange(booking.date, booking.endDate ?? undefined).length}
                  date={booking.date}
                />
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
