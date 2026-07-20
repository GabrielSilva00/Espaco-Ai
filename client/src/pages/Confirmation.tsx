import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Clock, FileText, MessageCircle, CalendarDays } from 'lucide-react'
import { Button, Skeleton } from '@/components/ui'
import { useContractByBooking } from '@/hooks/useContractBundle'
import { formatBRL, formatLongDate } from '@/utils/format'
import { PERIOD_LABELS } from '@/utils/constants'

export default function Confirmation() {
  const { bookingId = '' } = useParams()
  const { data, loading, reload } = useContractByBooking(bookingId)

  // Enquanto a reserva estiver PENDENTE, o pagamento ainda não foi confirmado
  // pelo webhook — refaz o fetch a cada 4s (limite ~2min) até confirmar.
  const pending = data?.booking.status === 'PENDING'
  const attempts = useRef(0)
  useEffect(() => {
    if (!pending) {
      attempts.current = 0
      return
    }
    if (attempts.current >= 30) return
    const t = setTimeout(() => {
      attempts.current += 1
      reload()
    }, 4000)
    return () => clearTimeout(t)
  }, [pending, data, reload])

  if (loading) {
    return (
      <div className="container-page max-w-xl py-16">
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-8 w-2/3" />
        <Skeleton className="mt-6 h-48 w-full" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl">Reserva não encontrada</h1>
        <Link to="/minhas-reservas" className="mt-4 inline-block text-primary underline">
          Ver minhas reservas
        </Link>
      </div>
    )
  }

  const { booking, space, contract } = data

  return (
    <div className="container-page flex max-w-xl flex-col items-center py-16 text-center">
      <span
        className={`flex h-16 w-16 items-center justify-center rounded-full ${
          booking.status === 'PENDING' ? 'bg-accent/15 text-accent-hover' : 'bg-success/10 text-success'
        }`}
      >
        {booking.status === 'PENDING' ? <Clock className="h-9 w-9" /> : <CheckCircle2 className="h-9 w-9" />}
      </span>
      {booking.status === 'PENDING' ? (
        <>
          <h1 className="mt-5 text-3xl">Aguardando pagamento</h1>
          <p className="mt-2 flex items-center justify-center gap-2 text-content-muted">
            <Clock className="h-4 w-4 animate-pulse" />
            Verificando a confirmação do pagamento…
          </p>
          <p className="mt-2 text-content-muted">
            Sua reserva em <strong className="text-content">{space.name}</strong> será confirmada
            automaticamente assim que o pagamento for aprovado. Você também receberá um e-mail.
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-5 text-3xl">Reserva confirmada!</h1>
          <p className="mt-2 text-content-muted">
            Seu evento em <strong className="text-content">{space.name}</strong> está garantido.
            Enviamos os detalhes por e-mail.
          </p>
        </>
      )}

      <div className="mt-8 w-full rounded-card border border-line bg-white p-6 text-left">
        <dl className="space-y-2 text-sm">
          <Row label="Espaço" value={space.name} />
          <Row
            label="Data"
            value={
              booking.endDate && booking.endDate !== booking.date
                ? `${formatLongDate(booking.date)} → ${formatLongDate(booking.endDate)}`
                : formatLongDate(booking.date)
            }
          />
          <Row
            label="Período"
            value={
              booking.startsPreviousEvening
                ? `${PERIOD_LABELS[booking.period]} + noite anterior`
                : PERIOD_LABELS[booking.period]
            }
          />
          <Row label={booking.status === 'PENDING' ? 'Total' : 'Total pago'} value={formatBRL(booking.totalPrice)} />
          <Row label="Nº do contrato" value={contract.contractNumber} />
        </dl>
      </div>

      <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
        <Link to={`/contrato/${contract.id}`}>
          <Button variant="secondary" fullWidth>
            <FileText className="h-4 w-4" /> Ver contrato
          </Button>
        </Link>
        <Link to="/mensagens">
          <Button variant="secondary" fullWidth>
            <MessageCircle className="h-4 w-4" /> Mensagem
          </Button>
        </Link>
        <Link to="/minhas-reservas">
          <Button fullWidth>
            <CalendarDays className="h-4 w-4" /> Minhas reservas
          </Button>
        </Link>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-content-muted">{label}</dt>
      <dd className="font-medium text-content">{value}</dd>
    </div>
  )
}
