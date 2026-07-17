import { useState } from 'react'
import { Copy, CreditCard, ExternalLink, Link2 } from 'lucide-react'
import type { Booking } from '@/types'
import { Badge, Button, Input, Modal, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import {
  EVENT_TYPE_LABELS,
  MANUAL_PAYMENT_LABELS,
  MANUAL_PAYMENT_STYLES,
  PERIOD_LABELS,
  manualPaymentDisplay,
} from '@/utils/constants'
import { formatBRLShort, formatLongDate } from '@/utils/format'

export default function PaymentLinks() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [linkModal, setLinkModal] = useState<{ booking: Booking; url: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data, loading, reload } = useAsync(async () => {
    const [bookings, spaces] = await Promise.all([
      api.bookings.manualForHost(hostId),
      api.spaces.byHost(hostId),
    ])
    const spaceNames: Record<string, string> = {}
    spaces.forEach((s) => (spaceNames[s.id] = s.name))
    return { bookings, spaceNames }
  }, [hostId])

  const linkFor = (b: Booking) => `${window.location.origin}/pagar/${b.paymentLinkToken}`

  const generate = async (b: Booking) => {
    setBusyId(b.id)
    setActionError(null)
    try {
      const { url } = await api.bookings.generatePaymentLink(b.id)
      await reload()
      setLinkModal({ booking: b, url })
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível gerar o link.')
    } finally {
      setBusyId(null)
    }
  }

  const cancel = async (b: Booking) => {
    if (!window.confirm('Cancelar o link de pagamento? O contrato digital e o valor "a receber" no Financeiro também serão cancelados.')) return
    setBusyId(b.id)
    setActionError(null)
    try {
      await api.bookings.cancelPaymentLink(b.id)
      await reload()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível cancelar o link.')
    } finally {
      setBusyId(null)
    }
  }

  const confirmReceipt = async (b: Booking) => {
    if (!window.confirm('Confirmar que o pagamento deste aluguel foi recebido?')) return
    setBusyId(b.id)
    setActionError(null)
    try {
      await api.bookings.confirmManualPayment(b.id)
      await reload()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível confirmar o recebimento.')
    } finally {
      setBusyId(null)
    }
  }

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard indisponível — o usuário pode copiar manualmente do campo */
    }
  }

  return (
    <div>
      <div>
        <h1 className="text-2xl">Link de pagamento</h1>
        <p className="text-content-muted">
          Gere um link de cobrança para os aluguéis registrados manualmente. Ao gerar o link, o
          site também gera o <strong>Contrato Digital</strong> e lança o valor como{' '}
          <strong>a receber</strong> no Financeiro. O cliente escolhe Pix ou cartão, aceita as
          regras da casa e o contrato — e o aluguel só é marcado como pago quando o pagamento é
          realmente confirmado.
        </p>
      </div>

      {actionError && (
        <p className="mt-4 rounded-input bg-error/10 px-3 py-2 text-sm text-error">{actionError}</p>
      )}

      <div className="mt-6">
        {loading ? (
          <Skeleton className="h-64" />
        ) : !data?.bookings.length ? (
          <div className="rounded-card border border-line bg-white p-8 text-center">
            <CreditCard className="mx-auto h-8 w-8 text-content-muted" />
            <p className="mt-3 font-medium">Nenhum aluguel manual registrado</p>
            <p className="mt-1 text-sm text-content-muted">
              Registre um aluguel manual no calendário para gerar um link de pagamento.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.bookings.map((b) => {
              const status = manualPaymentDisplay(b)
              const hasLink = !!b.paymentLinkToken
              const paid = status === 'PAID' || status === 'PAYMENT_LINK'
              return (
                <li key={b.id} className="flex flex-col rounded-card border border-line bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{b.clientName ?? 'Cliente'}</p>
                      <p className="truncate text-sm text-content-muted">
                        {data.spaceNames[b.spaceId] ?? 'Espaço'}
                      </p>
                    </div>
                    <span className={`rounded-badge px-2 py-0.5 text-xs font-medium ${MANUAL_PAYMENT_STYLES[status]}`}>
                      {MANUAL_PAYMENT_LABELS[status]}
                    </span>
                  </div>

                  <dl className="mt-3 space-y-1 text-sm">
                    <Row label="Evento" value={EVENT_TYPE_LABELS[b.eventType]} />
                    <Row label="Data" value={formatLongDate(b.date)} />
                    <Row label="Período" value={PERIOD_LABELS[b.period]} />
                    <Row label="Valor" value={formatBRLShort(b.totalPrice)} />
                  </dl>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {paid ? (
                      <Badge tone="success">Pagamento recebido</Badge>
                    ) : hasLink ? (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => setLinkModal({ booking: b, url: linkFor(b) })}>
                          <Link2 className="h-4 w-4" /> Ver link
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => window.open(linkFor(b), '_blank')}>
                          <ExternalLink className="h-4 w-4" /> Abrir
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-error"
                          loading={busyId === b.id}
                          onClick={() => void cancel(b)}
                        >
                          Cancelar link
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          loading={busyId === b.id}
                          onClick={() => void confirmReceipt(b)}
                        >
                          Confirmar recebimento
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" onClick={() => generate(b)} loading={busyId === b.id}>
                        <CreditCard className="h-4 w-4" /> Gerar link
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Modal open={!!linkModal} onClose={() => setLinkModal(null)} title="Link de pagamento">
        {linkModal && (
          <div className="space-y-4">
            <p className="text-sm text-content-muted">
              Envie este link para <strong>{linkModal.booking.clientName ?? 'o cliente'}</strong>.
              O Contrato Digital foi gerado e o valor já consta como <strong>a receber</strong> no
              Financeiro. Quando o pagamento for confirmado, a situação do aluguel será atualizada
              automaticamente.
            </p>
            <Input label="Link" value={linkModal.url} readOnly onFocus={(e) => e.currentTarget.select()} />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => window.open(linkModal.url, '_blank')}>
                <ExternalLink className="h-4 w-4" /> Abrir link
              </Button>
              <Button onClick={() => copy(linkModal.url)}>
                <Copy className="h-4 w-4" /> {copied ? 'Copiado!' : 'Copiar link'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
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
