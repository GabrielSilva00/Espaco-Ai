import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CheckCircle2, Clock, CreditCard, Lock, QrCode, ShieldCheck } from 'lucide-react'
import type { Booking, Contract } from '@/types'
import { Button, Checkbox, Img, Modal, Skeleton, ErrorState } from '@/components/ui'
import { ContractDocument } from '@/components/shared/ContractDocument'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { formatBRL, formatLongDate } from '@/utils/format'
import { cn } from '@/utils/cn'

type Method = 'CARD' | 'PIX'

export default function PayLink() {
  const { token = '' } = useParams()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [method, setMethod] = useState<Method>('PIX')
  const [acceptRules, setAcceptRules] = useState(false)
  const [acceptContract, setAcceptContract] = useState(false)
  const [contractRead, setContractRead] = useState(false)
  const [contractOpen, setContractOpen] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data, loading, error: loadError, reload } = useAsync(async () => {
    const loaded = await api.bookings.getByPaymentToken(token)
    if (!loaded) return null
    const [space, bundle] = await Promise.all([
      api.spaces.getById(loaded.spaceId),
      api.bookings.getPaymentLinkContract(token),
    ])
    return { booking: loaded, space, contract: bundle.contract, template: bundle.template }
  }, [token])

  const current = booking ?? data?.booking ?? null
  const alreadyPaid = !!current?.isPaid
  // Cliente iniciou o pagamento: aguardando a confirmação (webhook/anfitrião)
  const awaiting = !!current && !alreadyPaid && current.manualPaymentType === 'PAYMENT_LINK'

  // Enquanto aguarda a confirmação, consulta o status periodicamente.
  useEffect(() => {
    if (!awaiting) return
    const id = window.setInterval(async () => {
      try {
        const updated = await api.bookings.getByPaymentToken(token)
        if (updated) setBooking(updated)
        if (updated?.isPaid) window.clearInterval(id)
      } catch {
        /* rede instável: tenta de novo no próximo ciclo */
      }
    }, 5000)
    return () => window.clearInterval(id)
  }, [awaiting, token])

  const pay = async () => {
    setPaying(true)
    setError(null)
    try {
      const result = await api.bookings.payByLink(token, method)
      if (result.redirectUrl) {
        // Mercado Pago: o pagamento só é confirmado pelo webhook após a compensação.
        window.location.href = result.redirectUrl
        return
      }
      setBooking(result.booking)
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
  if (loadError) return <ErrorState onRetry={reload} className="py-24" />

  if (!data?.booking || !current) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-semibold sm:text-3xl">Link inválido</h1>
        <p className="mt-2 text-content-muted">Este link de pagamento não existe ou foi cancelado.</p>
        <Link to="/" className="mt-4 inline-block text-accent underline underline-offset-4 hover:text-accent-hover">
          Voltar para o início
        </Link>
      </div>
    )
  }

  const space = data.space
  // Contrato pode não existir em links antigos: monta um documento a partir da reserva.
  const contractDoc: Contract = data.contract ?? {
    id: 'preview',
    bookingId: current.id,
    contractNumber: '—',
    status: 'PENDING_SIGNATURE',
    cancellationPolicy: data.template?.cancellationPolicy ?? 'MODERATE',
    signedByClientAt: null,
    signedByHostAt: null,
    signatureHash: null,
    createdAt: current.createdAt,
    hostName: null,
    hostDoc: null,
    clientName: current.clientName ?? null,
    clientDoc: null,
  }

  const canPay = acceptRules && acceptContract && !paying

  const openContract = () => {
    setContractRead(true)
    setContractOpen(true)
  }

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
                <h1 className="mt-3 text-2xl font-semibold">Pagamento confirmado</h1>
                <p className="mt-1 text-content-muted">Sua reserva está garantida. Obrigado!</p>
              </div>
            ) : awaiting ? (
              <div className="text-center">
                <Clock className="mx-auto h-12 w-12 text-accent" />
                <h1 className="mt-3 text-2xl font-semibold">Aguardando confirmação</h1>
                <p className="mt-1 text-content-muted">
                  Recebemos a sua solicitação de pagamento. Assim que o valor for confirmado, esta
                  página será atualizada automaticamente e sua reserva estará garantida.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm font-medium text-accent">Pagamento seguro</p>
                <h1 className="mt-1 text-2xl font-semibold">{space?.name ?? 'Reserva'}</h1>
                <p className="text-content-muted">
                  {current.clientName ? `Olá, ${current.clientName}. ` : ''}Confira os detalhes,
                  aceite as regras e o contrato para pagar.
                </p>
              </>
            )}

            <dl className="mt-5 space-y-2 border-t border-line pt-5 text-sm">
              <Row label="Evento" value={EVENT_TYPE_LABELS[current.eventType]} />
              <Row label="Data" value={formatLongDate(current.date)} />
              {current.endDate && current.endDate !== current.date && (
                <Row label="Até" value={formatLongDate(current.endDate)} />
              )}
              <Row label="Período" value={PERIOD_LABELS[current.period]} />
              {current.guestsCount > 0 && <Row label="Convidados" value={String(current.guestsCount)} />}
            </dl>

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="text-content-muted">Total</span>
              <span className="font-display text-2xl font-semibold">{formatBRL(current.totalPrice)}</span>
            </div>

            {!alreadyPaid && !awaiting && (
              <>
                {/* Forma de pagamento */}
                <div className="mt-5">
                  <p className="mb-2 text-sm font-medium">Como você quer pagar?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <MethodTab
                      active={method === 'PIX'}
                      onClick={() => setMethod('PIX')}
                      icon={<QrCode className="h-4 w-4" />}
                      label="Pix"
                    />
                    <MethodTab
                      active={method === 'CARD'}
                      onClick={() => setMethod('CARD')}
                      icon={<CreditCard className="h-4 w-4" />}
                      label="Cartão de crédito"
                    />
                  </div>
                </div>

                {/* Regras da casa */}
                {space && space.rules.length > 0 && (
                  <div className="mt-5 rounded-input border border-line p-4">
                    <p className="mb-2 text-sm font-medium">Regras da casa</p>
                    <ul className="mb-3 space-y-1 text-sm text-content-muted">
                      {space.rules.map((r) => (
                        <li key={r.id}>
                          {r.isAllowed ? '✓' : '✕'} {r.description}
                        </li>
                      ))}
                    </ul>
                    <Checkbox
                      label="Li e aceito as regras da casa"
                      checked={acceptRules}
                      onChange={(e) => setAcceptRules(e.target.checked)}
                    />
                  </div>
                )}
                {space && space.rules.length === 0 && (
                  <div className="mt-5">
                    <Checkbox
                      label="Li e aceito as condições do espaço"
                      checked={acceptRules}
                      onChange={(e) => setAcceptRules(e.target.checked)}
                    />
                  </div>
                )}

                {/* Contrato de locação */}
                <div className="mt-4 rounded-input border border-line p-4">
                  <p className="mb-1 text-sm font-medium">Contrato de locação</p>
                  <button
                    type="button"
                    onClick={openContract}
                    className="mb-2 text-sm font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                  >
                    Ler contrato completo
                  </button>
                  <Checkbox
                    label="Li e aceito o contrato de locação"
                    checked={acceptContract}
                    disabled={!contractRead}
                    onChange={(e) => setAcceptContract(e.target.checked)}
                  />
                  {!contractRead && (
                    <p className="mt-1 text-xs text-content-muted">
                      Leia o contrato completo para habilitar o aceite.
                    </p>
                  )}
                </div>

                {error && <p className="mt-3 text-sm text-error">{error}</p>}

                <Button className="mt-5 w-full" loading={paying} disabled={!canPay} onClick={pay}>
                  <Lock className="h-4 w-4" />{' '}
                  {method === 'PIX' ? 'Pagar com Pix' : 'Pagar com cartão'}
                </Button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-content-muted">
                  <ShieldCheck className="h-3.5 w-3.5" /> O pagamento só é confirmado após a
                  compensação — nunca no clique.
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {space && (
        <Modal
          open={contractOpen}
          onClose={() => setContractOpen(false)}
          title="Contrato de locação"
          className="max-w-3xl"
        >
          <div className="max-h-[70vh] overflow-auto">
            <ContractDocument
              contract={contractDoc}
              booking={current}
              space={space}
              template={data.template}
            />
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              onClick={() => {
                setAcceptContract(true)
                setContractOpen(false)
              }}
            >
              Li e aceito o contrato
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function MethodTab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center justify-center gap-2 rounded-input border px-3 py-2.5 text-sm font-medium transition-colors',
        active ? 'border-primary bg-primary text-white' : 'border-line text-content hover:bg-surface-alt',
      )}
    >
      {icon}
      {label}
    </button>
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
