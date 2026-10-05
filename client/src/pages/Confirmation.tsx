import { useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarDays, CalendarX, CheckCircle2, Clock, FileText, MessageCircle } from 'lucide-react'
import { ErrorState, LinkButton, Skeleton, Stepper, SummaryRow } from '@/components/ui'
import { EmptyState } from '@/components/shared/EmptyState'
import { useContractByBooking } from '@/hooks/useContractBundle'
import { formatBRL, formatLongDate } from '@/utils/format'
import { PERIOD_LABELS } from '@/utils/constants'

export default function Confirmation() {
  const { bookingId = '' } = useParams()
  const { data, loading, error, reload } = useContractByBooking(bookingId)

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

  // Só mostra o esqueleto no primeiro carregamento (o polling não pisca a tela)
  if (loading && !data) {
    return (
      <div className="container-page max-w-xl py-16">
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-8 w-2/3" />
        <Skeleton className="mt-6 h-48 w-full" />
      </div>
    )
  }

  if (error && !data) return <ErrorState onRetry={reload} className="container-page py-24" />
  if (!data) {
    return (
      <EmptyState
        icon={CalendarX}
        title="Reserva não encontrada"
        description="Confira suas reservas para ver o status mais recente."
        className="py-24"
        action={<LinkButton to="/minhas-reservas">Ver minhas reservas</LinkButton>}
      />
    )
  }

  const { booking, space, contract } = data

  return (
    <div className="container-page flex max-w-xl flex-col items-center py-10 text-center sm:py-16">
      <Stepper
        className="mb-10"
        steps={['Revisão', 'Pagamento', 'Confirmação']}
        current={booking.status === 'PENDING' ? 1 : 3}
      />
      <span
        className={`flex h-16 w-16 items-center justify-center rounded-full ${
          booking.status === 'PENDING' ? 'bg-accent-soft text-accent-strong' : 'bg-success-soft text-success'
        }`}
      >
        {booking.status === 'PENDING' ? <Clock className="h-9 w-9" /> : <CheckCircle2 className="h-9 w-9" />}
      </span>
      {booking.status === 'PENDING' ? (
        <>
          <h1 className="mt-5 text-2xl font-semibold sm:text-3xl">Aguardando pagamento</h1>
          <p role="status" className="mt-2 flex items-center justify-center gap-2 text-content-muted">
            <Clock className="h-4 w-4 animate-pulse" aria-hidden />
            Verificando a confirmação do pagamento…
          </p>
          <p className="mt-2 text-content-muted">
            Sua reserva em <strong className="text-content">{space.name}</strong> será confirmada
            automaticamente assim que o pagamento for aprovado. Você também receberá um e-mail.
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-5 text-2xl font-semibold sm:text-3xl">Reserva confirmada!</h1>
          <p className="mt-2 text-content-muted">
            Seu evento em <strong className="text-content">{space.name}</strong> está garantido.
            Enviamos os detalhes por e-mail.
          </p>
        </>
      )}

      <div className="mt-8 w-full rounded-card border border-line bg-white p-6 text-left">
        <div className="space-y-2.5">
          <SummaryRow label="Espaço" value={space.name} />
          <SummaryRow
            label="Data"
            value={
              booking.endDate && booking.endDate !== booking.date
                ? `${formatLongDate(booking.date)} → ${formatLongDate(booking.endDate)}`
                : formatLongDate(booking.date)
            }
          />
          <SummaryRow
            label="Período"
            value={
              booking.startsPreviousEvening
                ? `${PERIOD_LABELS[booking.period]} + noite anterior`
                : PERIOD_LABELS[booking.period]
            }
          />
          <SummaryRow label="Nº do contrato" value={contract.contractNumber} />
          <SummaryRow strong label={booking.status === 'PENDING' ? 'Total' : 'Total pago'} value={formatBRL(booking.totalPrice)} />
        </div>
      </div>

      <div className="mt-6 grid w-full gap-3 sm:grid-cols-3">
        <LinkButton to="/minhas-reservas" fullWidth className="sm:order-last">
          <CalendarDays className="h-4 w-4" aria-hidden /> Minhas reservas
        </LinkButton>
        <LinkButton to={`/contrato/${contract.id}`} variant="secondary" fullWidth>
          <FileText className="h-4 w-4" aria-hidden /> Ver contrato
        </LinkButton>
        <LinkButton to="/mensagens" variant="secondary" fullWidth>
          <MessageCircle className="h-4 w-4" aria-hidden /> Mensagens
        </LinkButton>
      </div>
    </div>
  )
}
