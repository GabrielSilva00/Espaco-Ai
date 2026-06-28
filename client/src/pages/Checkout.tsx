import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CreditCard, Lock, ShieldCheck } from 'lucide-react'
import { Button, Checkbox, Img, Input, Modal } from '@/components/ui'
import { useBookingStore } from '@/stores/bookingStore'
import { computePriceBreakdown } from '@/utils/pricing'
import { formatBRL, formatLongDate, maskCEP } from '@/utils/format'
import {
  CANCELLATION_POLICY_LABELS,
  EVENT_TYPE_LABELS,
  PERIOD_LABELS,
} from '@/utils/constants'
import { api } from '@/services'
import { createCheckoutPreference, isMercadoPagoConfigured } from '@/lib/payments'
import { sendBookingConfirmation } from '@/lib/notify'

export default function Checkout() {
  const navigate = useNavigate()
  const draft = useBookingStore((s) => s.draft)
  const clearDraft = useBookingStore((s) => s.clearDraft)

  const [acceptRules, setAcceptRules] = useState(false)
  const [acceptContract, setAcceptContract] = useState(false)
  const [contractOpen, setContractOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cardCep, setCardCep] = useState('')

  if (!draft) return <Navigate to="/buscar" replace />

  const { space } = draft
  const breakdown = computePriceBreakdown({
    space,
    period: draft.period,
    date: draft.date,
    guests: draft.guestsCount,
  })

  const canSubmit = acceptRules && acceptContract && !submitting

  const confirm = async () => {
    setSubmitting(true)
    try {
      const booking = await api.bookings.create({
        spaceId: space.id,
        eventType: draft.eventType,
        date: draft.date,
        period: draft.period,
        guestsCount: draft.guestsCount,
        // Com Mercado Pago, a reserva nasce PENDING e o webhook confirma após o pagamento.
        requiresPayment: isMercadoPagoConfigured(),
      })
      clearDraft()
      // Se o Mercado Pago estiver configurado, vai para o Checkout Pro (split).
      if (isMercadoPagoConfigured()) {
        try {
          const initPoint = await createCheckoutPreference(booking.id)
          window.location.href = initPoint
          return
        } catch (err) {
          // Falha ao criar preferência → segue para a confirmação (modo demo)
          console.warn('Mercado Pago indisponível, seguindo para confirmação:', err)
        }
      }
      // Sem redirecionamento ao MP: dispara o e-mail de confirmação aqui.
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
              Ambiente de demonstração — nenhum valor é cobrado. Integração com gateway de pagamento
              (Pix / cartão) prevista para a próxima fase.
            </p>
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
              Um contrato será gerado automaticamente com a política de cancelamento{' '}
              <strong>{CANCELLATION_POLICY_LABELS.MODERATE}</strong>.
            </p>
            <button
              type="button"
              onClick={() => setContractOpen(true)}
              className="mb-3 text-sm font-medium text-primary underline"
            >
              Visualizar termos do contrato
            </button>
            <Checkbox
              label="Li e aceito o contrato de locação"
              checked={acceptContract}
              onChange={(e) => setAcceptContract(e.target.checked)}
            />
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
                  <SummaryRow label="Data" value={formatLongDate(draft.date)} />
                  <SummaryRow label="Período" value={PERIOD_LABELS[draft.period]} />
                  <SummaryRow label="Convidados" value={String(draft.guestsCount)} />
                </dl>
                <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
                  <SummaryRow label="Locação" value={formatBRL(breakdown.base)} muted />
                  {breakdown.weekendAdjustment > 0 && (
                    <SummaryRow label="Fim de semana" value={formatBRL(breakdown.weekendAdjustment)} muted />
                  )}
                  <SummaryRow label="Limpeza" value={formatBRL(breakdown.cleaningFee)} muted />
                  <SummaryRow label="Taxa de serviço" value={formatBRL(breakdown.serviceFee)} muted />
                  <div className="flex justify-between border-t border-line pt-2 font-semibold">
                    <span>Total</span>
                    <span>{formatBRL(breakdown.total)}</span>
                  </div>
                </dl>
                <Button fullWidth size="lg" className="mt-5" disabled={!canSubmit} loading={submitting} onClick={confirm}>
                  <Lock className="h-4 w-4" /> Confirmar e pagar
                </Button>
                <p className="mt-2 text-center text-xs text-content-muted">
                  + caução de {formatBRL(space.depositAmount)} (pré-autorizada)
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal open={contractOpen} onClose={() => setContractOpen(false)} title="Termos do contrato">
        <div className="space-y-3 text-sm text-content-muted">
          <p>
            A EspaçoAI intermedia a locação entre o anfitrião e você, gerando o contrato e
            processando o pagamento.
          </p>
          <p><strong>Política de cancelamento:</strong> {CANCELLATION_POLICY_LABELS.MODERATE}.</p>
          <p>
            <strong>Caução:</strong> {formatBRL(space.depositAmount)}, liberada após o evento,
            descontados eventuais danos.
          </p>
          <p>O contrato completo, com assinatura digital, fica disponível após a confirmação.</p>
        </div>
      </Modal>
    </div>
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
