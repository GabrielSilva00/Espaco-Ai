import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CreditCard, Lock, QrCode, ShieldCheck } from 'lucide-react'
import type { Booking, Contract } from '@/types'
import { Button, Checkbox, Img, Input, Modal } from '@/components/ui'
import { ContractDocument } from '@/components/shared/ContractDocument'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useBookingStore } from '@/stores/bookingStore'
import { computeRangeBreakdown, datesInRange, previousDay } from '@/utils/pricing'
import { formatBRL, formatLongDate, maskCEP } from '@/utils/format'
import { EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { api } from '@/services'
import { createCheckoutPreference, isMercadoPagoConfigured } from '@/lib/payments'
import { sendBookingConfirmation } from '@/lib/notify'
import { cn } from '@/utils/cn'

type PaymentMethod = 'CARD' | 'PIX'

export default function Checkout() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const draft = useBookingStore((s) => s.draft)
  const clearDraft = useBookingStore((s) => s.clearDraft)

  const [payment, setPayment] = useState<PaymentMethod>('CARD')
  const [acceptRules, setAcceptRules] = useState(false)
  const [acceptContract, setAcceptContract] = useState(false)
  const [contractRead, setContractRead] = useState(false)
  const [contractOpen, setContractOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [cardCep, setCardCep] = useState('')

  // Dados para pré-visualizar o contrato completo antes do aceite.
  const { data: preview } = useAsync(async () => {
    if (!draft) return null
    const [template, hostUser] = await Promise.all([
      api.contracts.getTemplate(draft.space.hostId),
      api.users.getById(draft.space.hostId),
    ])
    return { template, hostUser }
  }, [draft?.space.id])

  // Não redireciona quando o draft foi limpo logo após confirmar (evita corrida
  // com a navegação para a confirmação).
  if (!draft && !submitted) return <Navigate to="/buscar" replace />
  if (!draft) return null

  const { space } = draft
  const addons = draft.addons ?? []
  const breakdown = computeRangeBreakdown({
    space,
    period: draft.period,
    date: draft.date,
    endDate: draft.endDate,
    startsPreviousEvening: draft.startsPreviousEvening,
    addons,
  })
  const dayCount = datesInRange(draft.date, draft.endDate).length
  const dateLabel =
    draft.endDate && draft.endDate !== draft.date
      ? `${formatLongDate(draft.date)} → ${formatLongDate(draft.endDate)}`
      : formatLongDate(draft.date)
  const selectedPricing = space.pricing.find((p) => p.period === draft.period)
  const eveningPricing = space.pricing.find((p) => p.period === 'EVENING')
  const checkInLabel = draft.startsPreviousEvening
    ? `${eveningPricing?.checkIn ?? '18:00'} de ${formatLongDate(previousDay(draft.date))}`
    : selectedPricing?.checkIn ?? null
  const checkOutLabel = selectedPricing?.checkOut ?? null

  // Contrato de pré-visualização (não persistido) montado a partir do rascunho.
  const previewBooking: Booking = {
    id: 'preview',
    spaceId: space.id,
    clientId: user?.id ?? '',
    eventType: draft.eventType,
    date: draft.date,
    endDate: draft.endDate ?? null,
    period: draft.period,
    startsPreviousEvening: draft.startsPreviousEvening ?? false,
    guestsCount: draft.guestsCount,
    status: 'PENDING',
    breakdown,
    totalPrice: breakdown.total,
    addons,
    contractId: null,
    createdAt: new Date().toISOString(),
  }
  const previewContract: Contract = {
    id: 'preview',
    bookingId: 'preview',
    contractNumber: '(gerado ao confirmar)',
    status: 'DRAFT',
    cancellationPolicy: preview?.template?.cancellationPolicy ?? 'MODERATE',
    signedByClientAt: null,
    signedByHostAt: null,
    signatureHash: null,
    createdAt: new Date().toISOString(),
    hostName: preview?.hostUser?.name ?? 'Anfitrião',
    hostDoc: '—',
    clientName: user?.name ?? 'Locatário',
    clientDoc: user?.cpf ?? '—',
  }

  const canSubmit = acceptRules && acceptContract && !submitting

  const openContract = () => {
    setContractRead(true)
    setContractOpen(true)
  }

  const confirm = async () => {
    setSubmitting(true)
    try {
      const booking = await api.bookings.create({
        spaceId: space.id,
        eventType: draft.eventType,
        date: draft.date,
        endDate: draft.endDate,
        period: draft.period,
        startsPreviousEvening: draft.startsPreviousEvening,
        guestsCount: draft.guestsCount,
        addons: addons.map((a) => ({ addonId: a.addonId, quantity: a.quantity })),
        // A reserva nasce sempre PENDING e só é CONFIRMADA quando o pagamento é
        // efetivamente aprovado (webhook do Mercado Pago). Nunca confirma no clique.
        requiresPayment: true,
      })
      setSubmitted(true)
      clearDraft()
      // Se o Mercado Pago estiver configurado, vai para o Checkout Pro (split).
      if (isMercadoPagoConfigured()) {
        try {
          const initPoint = await createCheckoutPreference(booking.id)
          window.location.href = initPoint
          return
        } catch (err) {
          console.warn('Mercado Pago indisponível, seguindo para confirmação:', err)
        }
      }
      // Sem redirecionamento ao MP: dispara o e-mail de confirmação (contrato + reserva).
      void sendBookingConfirmation(booking.id)
      navigate(`/confirmacao/${booking.id}`, { replace: true })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl sm:text-3xl">Finalizar reserva</h1>

      <div className="mt-6 flex flex-col gap-8 lg:flex-row">
        {/* Coluna de formulários */}
        <div className="min-w-0 flex-1 space-y-8">
          <Card title="Pagamento" icon={<CreditCard className="h-5 w-5" />}>
            <p className="mb-4 text-sm text-content-muted">
              Ambiente de demonstração — nenhum valor é cobrado.
            </p>

            {/* Seletor de forma de pagamento */}
            <div className="mb-4 grid grid-cols-2 gap-2">
              <PaymentTab active={payment === 'CARD'} onClick={() => setPayment('CARD')} icon={<CreditCard className="h-4 w-4" />} label="Cartão de crédito" />
              <PaymentTab active={payment === 'PIX'} onClick={() => setPayment('PIX')} icon={<QrCode className="h-4 w-4" />} label="Pix" />
            </div>

            {payment === 'CARD' ? (
              <div className="space-y-3">
                <Input label="Número do cartão" placeholder="0000 0000 0000 0000" inputMode="numeric" />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Validade" placeholder="MM/AA" />
                  <Input label="CVV" placeholder="123" inputMode="numeric" />
                </div>
                <Input label="Nome no cartão" placeholder="Como impresso no cartão" />
                <Input
                  label="CEP de cobrança"
                  placeholder="00000-000"
                  value={cardCep}
                  onChange={(e) => setCardCep(maskCEP(e.target.value))}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-input border border-line bg-surface-alt/50 p-5 text-center">
                <div className="flex h-32 w-32 items-center justify-center rounded-card border border-line bg-white text-content-muted">
                  <QrCode className="h-16 w-16" />
                </div>
                <p className="text-sm text-content-muted">
                  Ao confirmar, geramos o QR Code e o código copia-e-cola do Pix. A reserva é
                  confirmada automaticamente após a compensação (segundos).
                </p>
              </div>
            )}
          </Card>

          <Card title="Regras da casa" icon={<ShieldCheck className="h-5 w-5" />}>
            <ul className="mb-4 space-y-1.5 text-sm text-content-muted">
              {space.rules.map((r) => (
                <li key={r.id}>
                  {r.isAllowed ? '✓' : '✕'} {r.description}
                </li>
              ))}
            </ul>
            <Checkbox
              label="Li e aceito as regras da casa deste espaço"
              checked={acceptRules}
              onChange={(e) => setAcceptRules(e.target.checked)}
            />
          </Card>

          <Card title="Contrato de locação">
            <p className="mb-3 text-sm text-content-muted">
              Ao confirmar, o contrato é gerado com o seu nome (<strong>{user?.name}</strong>) e
              enviado, junto da confirmação da reserva, para o seu e-mail.
            </p>
            <button
              type="button"
              onClick={openContract}
              className="mb-3 text-sm font-medium text-primary underline"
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
          </Card>
        </div>

        {/* Resumo */}
        <aside className="lg:w-[360px] lg:flex-shrink-0">
          <div className="lg:sticky lg:top-20">
            <div className="overflow-hidden rounded-card border border-line bg-white">
              <Img src={space.photos[0]?.url} alt={space.name} fallbackSeed={space.id} className="aspect-[16/9] w-full" />
              <div className="p-5">
                <h2 className="font-display text-xl">{space.name}</h2>
                <p className="text-sm text-content-muted">{space.city} – {space.state}</p>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <SummaryRow label="Evento" value={EVENT_TYPE_LABELS[draft.eventType]} />
                  <SummaryRow label="Data" value={dateLabel} />
                  <SummaryRow
                    label="Período"
                    value={
                      draft.startsPreviousEvening
                        ? `${PERIOD_LABELS[draft.period]} + noite anterior`
                        : PERIOD_LABELS[draft.period]
                    }
                  />
                  {checkInLabel && <SummaryRow label="Check-in" value={checkInLabel} />}
                  {checkOutLabel && <SummaryRow label="Check-out" value={checkOutLabel} />}
                  <SummaryRow label="Convidados" value={String(draft.guestsCount)} />
                </dl>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <SummaryRow label={dayCount > 1 ? `Locação (${dayCount} dias)` : 'Locação'} value={formatBRL(breakdown.base)} muted />
                  {(breakdown.previousEveningBase ?? 0) > 0 && (
                    <SummaryRow
                      label={`Noite anterior (${formatLongDate(previousDay(draft.date))})`}
                      value={formatBRL(breakdown.previousEveningBase ?? 0)}
                      muted
                    />
                  )}
                  {breakdown.weekendAdjustment > 0 && (
                    <SummaryRow label="Fim de semana" value={formatBRL(breakdown.weekendAdjustment)} muted />
                  )}
                  <SummaryRow label="Limpeza" value={formatBRL(breakdown.cleaningFee)} muted />
                  {addons.map((a) => (
                    <SummaryRow key={a.addonId} label={a.name} value={formatBRL(a.price * a.quantity)} muted />
                  ))}
                  <div className="flex justify-between border-t border-line pt-2 font-semibold">
                    <span>Total</span>
                    <span>{formatBRL(breakdown.total)}</span>
                  </div>
                </dl>
                <Button fullWidth size="lg" className="mt-5" disabled={!canSubmit} loading={submitting} onClick={confirm}>
                  <Lock className="h-4 w-4" /> {payment === 'PIX' ? 'Confirmar e gerar Pix' : 'Confirmar e pagar'}
                </Button>
                <p className="mt-2 text-center text-xs text-content-muted">
                  + caução de {formatBRL(space.depositAmount)} (pré-autorizada)
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal open={contractOpen} onClose={() => setContractOpen(false)} title="Contrato de locação" className="max-w-3xl">
        <div className="max-h-[70vh] overflow-auto">
          <ContractDocument
            contract={previewContract}
            booking={previewBooking}
            space={space}
            template={preview?.template ?? null}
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
    </div>
  )
}

function PaymentTab({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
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

function Card({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <h2 className="mb-3 flex items-center gap-2 text-xl">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  )
}

function SummaryRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className={muted ? 'text-content-muted' : 'text-content-muted'}>{label}</span>
      <span className="text-content">{value}</span>
    </div>
  )
}
