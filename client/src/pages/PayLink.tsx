import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react'
import type { Booking } from '@/types'
import { Button, Img, Skeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { formatBRL, formatLongDate } from '@/utils/format'

export default function PayLink() {
  const { token = '' } = useParams()
  const [paidBooking, setPaidBooking] = useState<Booking | null>(null)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data, loading } = useAsync(async () => {
    const booking = await api.bookings.getByPaymentToken(token)
    const space = booking ? await api.spaces.getById(booking.spaceId) : null
    return { booking, space }
  }, [token])

  const pay = async () => {
    setPaying(true)
    setError(null)
    try {
      const updated = await api.bookings.payByLink(token)
      setPaidBooking(updated)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível processar o pagamento.')
    } finally {
      setPaying(false)
    }
  }

  if (loading) {
    return (
      <div className="container-page max-w-lg py-12">
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (!data?.booking) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl">Link inválido</h1>
        <p className="mt-2 text-content-muted">Este link de pagamento não existe ou expirou.</p>
        <Link to="/" className="mt-4 inline-block text-primary underline">
          Voltar para o início
        </Link>
      </div>
    )
  }

  const booking = paidBooking ?? data.booking
  const space = data.space
  const alreadyPaid = booking.isPaid

  return (
    <div className="bg-surface-alt py-10">
      <div className="container-page max-w-lg">
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-lift">
          {space?.photos?.[0]?.url && (
            <Img
              src={space.photos[0].url}
              alt={space.name}
              fallbackSeed={space.id}
              className="h-40 w-full"
            />
          )}
          <div className="p-6">
            {alreadyPaid ? (
              <div className="text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
                <h1 className="mt-3 text-2xl">Pagamento confirmado</h1>
                <p className="mt-1 text-content-muted">
                  Sua reserva está garantida. Obrigado!
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm font-medium text-accent">Pagamento seguro</p>
                <h1 className="mt-1 text-2xl">{space?.name ?? 'Reserva'}</h1>
                <p className="text-content-muted">
                  {booking.clientName ? `Olá, ${booking.clientName}. ` : ''}Confira os detalhes antes
                  de pagar.
                </p>
              </>
            )}

            <dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
              <Row label="Evento" value={EVENT_TYPE_LABELS[booking.eventType]} />
              <Row label="Data" value={formatLongDate(booking.date)} />
              {booking.endDate && booking.endDate !== booking.date && (
                <Row label="Até" value={formatLongDate(booking.endDate)} />
              )}
              <Row label="Período" value={PERIOD_LABELS[booking.period]} />
              {booking.guestsCount > 0 && <Row label="Convidados" value={String(booking.guestsCount)} />}
            </dl>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="text-content-muted">Total</span>
              <span className="font-display text-2xl font-semibold">{formatBRL(booking.totalPrice)}</span>
            </div>

            {error && <p className="mt-3 text-sm text-error">{error}</p>}

            {!alreadyPaid && (
              <>
                <Button className="mt-5 w-full" loading={paying} onClick={pay}>
                  <Lock className="h-4 w-4" /> Pagar agora
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-content-muted">
                  <ShieldCheck className="h-3.5 w-3.5" /> Pagamento processado com segurança
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-content-muted">{label}</dt>
      <dd className="text-right font-medium text-content">{value}</dd>
    </div>
  )
}
