import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarX, CheckCircle2 } from 'lucide-react'
import type { Booking, BookingStatus, CancellationPolicy, Space } from '@/types'
import { Button, Modal, Tabs } from '@/components/ui'
import { EmptyState } from '@/components/shared/EmptyState'
import { BookingCard } from '@/components/cards/BookingCard'
import { BookingDetailsModal } from '@/components/host/BookingDetailsModal'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { computeRefund, refundExplanation } from '@/utils/cancellation'
import { formatBRL, formatLongDate } from '@/utils/format'

export default function MyBookings() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<{ booking: Booking; space: Space } | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{
    booking: Booking
    space: Space
    policy: CancellationPolicy
  } | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelDone, setCancelDone] = useState<string | null>(null)
  const [tab, setTab] = useState<BookingStatus>('CONFIRMED')

  const { data, loading, reload } = useAsync(async () => {
    if (!user) return []
    const bookings = await api.bookings.byUser(user.id)
    const spaces = await Promise.all(bookings.map((b) => api.spaces.getById(b.spaceId)))
    return bookings.map((b, i) => ({ booking: b, space: spaces[i]! })).filter((x) => x.space)
  }, [user?.id])

  if (!user) return null

  const openCancel = async (x: { booking: Booking; space: Space }) => {
    setCancelDone(null)
    let policy: CancellationPolicy = 'MODERATE'
    if (x.booking.contractId) {
      const contract = await api.contracts.getById(x.booking.contractId)
      if (contract) policy = contract.cancellationPolicy
    }
    setCancelTarget({ ...x, policy })
  }

  const confirmCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const { refund } = await api.bookings.cancel(cancelTarget.booking.id)
      setCancelTarget(null)
      setCancelDone(
        refund > 0
          ? `Sua reserva foi cancelada. O reembolso de ${formatBRL(refund)} será estornado na forma de pagamento original.`
          : 'Sua reserva foi cancelada com sucesso.',
      )
      setTab('CANCELLED')
      reload()
    } finally {
      setCancelling(false)
    }
  }

  const TAB_ITEMS: { value: BookingStatus; label: string }[] = [
    { value: 'CONFIRMED', label: 'Confirmadas' },
    { value: 'PENDING', label: 'Pendentes' },
    { value: 'CANCELLED', label: 'Canceladas' },
    { value: 'COMPLETED', label: 'Concluídas' },
  ]

  const content = () => {
    if (loading) return <p className="text-content-muted">Carregando reservas…</p>
    if (!data?.length) {
      return (
        <EmptyState
          icon={CalendarX}
          title="Você ainda não tem reservas"
          description="Encontre o espaço perfeito para o seu próximo evento."
          action={
            <Link to="/buscar">
              <Button>Buscar espaços</Button>
            </Link>
          }
        />
      )
    }

    const list = data.filter((x) => x.booking.status === tab)
    // Textos gramaticalmente corretos por estado (o antigo concatenava o rótulo
    // plural com "reserva" singular → "Nenhuma reserva confirmadas").
    const EMPTY_BY_STATUS: Record<BookingStatus, string> = {
      CONFIRMED: 'Você ainda não tem reservas confirmadas.',
      PENDING: 'Nenhuma reserva aguardando pagamento.',
      CANCELLED: 'Nenhuma reserva cancelada.',
      COMPLETED: 'Você ainda não concluiu nenhum evento.',
    }

    return (
      <div>
        <Tabs wrap tabs={TAB_ITEMS} active={tab} onChange={(v) => setTab(v as BookingStatus)} />
        <div className="mt-6">
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-card border border-line bg-white px-4 py-10 text-center">
              <p className="text-sm text-content-muted">{EMPTY_BY_STATUS[tab]}</p>
              <Link to="/buscar">
                <Button variant="secondary">Explorar espaços</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {list.map((x) => (
                <BookingCard
                  key={x.booking.id}
                  booking={x.booking}
                  space={x.space}
                  onDetails={() => setSelected(x)}
                  onCancel={() => void openCancel(x)}
                  onPay={() => navigate(`/minhas-reservas/${x.booking.id}/pagar`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <h1 className="text-2xl sm:text-3xl">Minhas reservas</h1>
      <p className="mt-1 text-sm text-content-muted">Acompanhe, pague e gerencie suas reservas.</p>

      <div className="mt-6">{content()}</div>

      <BookingDetailsModal
        open={!!selected}
        onClose={() => setSelected(null)}
        booking={selected?.booking ?? null}
        spaceName={selected?.space.name}
        space={selected?.space}
        clientName={user?.name}
      />

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancelar reserva">
        {cancelTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-content-muted">
              Você está cancelando a reserva em <strong className="text-content">{cancelTarget.space.name}</strong>{' '}
              para {formatLongDate(cancelTarget.booking.date)}.
            </p>
            {(() => {
              const refund = computeRefund(
                cancelTarget.booking.date,
                cancelTarget.booking.totalPrice,
                cancelTarget.policy,
              )
              return (
                <div className="rounded-input border border-line p-3">
                  <p className="text-xs text-content-muted">{refundExplanation(cancelTarget.policy)}</p>
                  <div className="mt-2 flex items-center justify-between font-medium">
                    <span>Reembolso estimado ({Math.round(refund.percent * 100)}%)</span>
                    <span className={refund.amount > 0 ? 'text-success' : 'text-content-muted'}>
                      {formatBRL(refund.amount)}
                    </span>
                  </div>
                  {!cancelTarget.booking.isPaid && (
                    <p className="mt-1 text-xs text-content-muted">
                      Como o pagamento ainda não foi confirmado, não há valor a reembolsar.
                    </p>
                  )}
                </div>
              )
            })()}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setCancelTarget(null)} disabled={cancelling}>
                Manter reserva
              </Button>
              <Button className="text-white" loading={cancelling} onClick={() => void confirmCancel()}>
                Confirmar cancelamento
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Popup de confirmação do cancelamento */}
      <Modal open={!!cancelDone} onClose={() => setCancelDone(null)} title="Reserva cancelada">
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success/10">
            <CheckCircle2 className="h-8 w-8 text-success" />
          </span>
          <p className="text-sm text-content-muted">{cancelDone}</p>
          <Button fullWidth onClick={() => setCancelDone(null)}>
            Entendi
          </Button>
        </div>
      </Modal>
    </div>
  )
}
