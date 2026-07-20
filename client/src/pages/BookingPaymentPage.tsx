import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Img, Skeleton } from '@/components/ui'
import { BookingPayment } from '@/components/shared/BookingPayment'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { getCheckoutPublicKey } from '@/lib/payments'
import { formatBRL, formatLongDate } from '@/utils/format'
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

  const { data, loading } = useAsync(async () => {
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

  const booking = data?.booking ?? null
  if (!booking) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl">Reserva não encontrada</h1>
        <Link to="/minhas-reservas" className="mt-4 inline-block text-primary underline">
          Voltar para minhas reservas
        </Link>
      </div>
    )
  }

  // Só o dono paga; e apenas reservas pendentes.
  if (user && booking.clientId !== user.id) return <Navigate to="/minhas-reservas" replace />
  if (booking.status !== 'PENDING') return <Navigate to={`/confirmacao/${booking.id}`} replace />

  const space = data?.space ?? null
  const publicKey = data?.publicKey ?? null

  return (
    <div className="container-page py-6 sm:py-8">
      <h1 className="text-2xl sm:text-3xl">Pagar reserva</h1>

      <div className="mt-6 flex flex-col gap-8 lg:flex-row">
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
            <div className="rounded-card border border-line bg-white p-5">
              <p className="text-sm text-content-muted">
                O pagamento online não está disponível para esta reserva no momento. Entre em contato
                com o anfitrião pelo chat para concluir o pagamento.
              </p>
              <Link to="/mensagens" className="mt-3 inline-block text-sm font-medium text-primary underline">
                Ir para mensagens
              </Link>
            </div>
          )}
        </div>

        {space && (
          <aside className="lg:w-[360px] lg:flex-shrink-0">
            <div className="overflow-hidden rounded-card border border-line bg-white">
              <Img src={space.photos[0]?.url} alt={space.name} fallbackSeed={space.id} className="aspect-[16/9] w-full" />
              <div className="p-5">
                <h2 className="font-display text-xl">{space.name}</h2>
                <p className="text-sm text-content-muted">{space.city} – {space.state}</p>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-content-muted">Data</span>
                    <span>{formatLongDate(booking.date)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-content-muted">Período</span>
                    <span>{PERIOD_LABELS[booking.period]}</span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 font-semibold">
                    <span>Total</span>
                    <span>{formatBRL(booking.totalPrice)}</span>
                  </div>
                </dl>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
