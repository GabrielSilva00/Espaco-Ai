import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarX, CheckCircle2 } from 'lucide-react'
import type { Booking, BookingStatus, CancellationPolicy, Space } from '@/types'
import { Button, ErrorState, LinkButton, Modal, PageHeader, Skeleton, Tabs, toast } from '@/components/ui'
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
  // null = ainda não escolhida pelo usuário (abre na aba mais útil)
  const [chosenTab, setChosenTab] = useState<BookingStatus | null>(null)

  const { data, loading, error, reload } = useAsync(async () => {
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
      setChosenTab('CANCELLED')
      reload()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível cancelar. Tente novamente.')
    } finally {
      setCancelling(false)
    }
  }

  const countOf = (st: BookingStatus) => data?.filter((x) => x.booking.status === st).length ?? 0
  // Abre direto onde há ação: pendentes (precisam de pagamento) > confirmadas > a primeira com itens
  const order: BookingStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED']
  const tab: BookingStatus = chosenTab ?? order.find((st) => countOf(st) > 0) ?? 'CONFIRMED'
  const setTab = setChosenTab

  const TAB_ITEMS: { value: BookingStatus; label: string }[] = [
    { value: 'PENDING', label: 'Aguardando pagamento' },
    { value: 'CONFIRMED', label: 'Confirmadas' },
    { value: 'COMPLETED', label: 'Concluídas' },
    { value: 'CANCELLED', label: 'Canceladas' },
  ].map((t) => {
    const n = countOf(t.value as BookingStatus)
    return { value: t.value as BookingStatus, label: n > 0 ? `${t.label} (${n})` : t.label }
  })

  const content = () => {
    if (loading && !data)
      return (
        <div className="space-y-4" role="status" aria-label="Carregando reservas">
          <Skeleton className="h-10 w-80 rounded-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      )
    if (error) return <ErrorState onRetry={reload} />
    if (!data?.length) {
      return (
        <EmptyState
          icon={CalendarX}
          title="Você ainda não tem reservas"
          description="Encontre o espaço perfeito para o seu próximo evento."
          action={
            <LinkButton to="/buscar">Buscar espaços</LinkButton>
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
        <Tabs label="Situação da reserva" tabs={TAB_ITEMS} active={tab} onChange={(v) => setTab(v as BookingStatus)} />
        <div className="mt-6">
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-line px-4 py-12 text-center">
              <p className="text-content-muted">{EMPTY_BY_STATUS[tab]}</p>
              <LinkButton to="/buscar" variant="secondary">Explorar espaços</LinkButton>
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
      <PageHeader title="Minhas reservas" description="Acompanhe, pague e gerencie suas reservas." />

      <div className="mt-8">{content()}</div>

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
              <Button variant="danger" loading={cancelling} onClick={() => void confirmCancel()}>
                Confirmar cancelamento
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Popup de confirmação do cancelamento */}
      <Modal open={!!cancelDone} onClose={() => setCancelDone(null)} title="Reserva cancelada">
        <div className="flex flex-col items-center gap-4 py-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft">
            <CheckCircle2 className="h-8 w-8 text-success" aria-hidden />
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
