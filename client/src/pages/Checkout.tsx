import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Lock, ShieldCheck } from 'lucide-react'
import type { Booking, Contract } from '@/types'
import { Button, Checkbox, Img, Modal } from '@/components/ui'
import { ContractDocument } from '@/components/shared/ContractDocument'
import { BookingPayment } from '@/components/shared/BookingPayment'
import { EmailVerificationCard } from '@/components/shared/EmailVerificationCard'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useBookingStore } from '@/stores/bookingStore'
import { computeRangeBreakdown, datesInRange, previousDay } from '@/utils/pricing'
import { formatBRL, formatLongDate } from '@/utils/format'
import { EVENT_TYPE_LABELS, PERIOD_LABELS } from '@/utils/constants'
import { api } from '@/services'
import {
  createCheckoutPreference,
  getCheckoutPublicKey,
  isMercadoPagoConfigured,
} from '@/lib/payments'
import { sendBookingConfirmation } from '@/lib/notify'

type Phase = 'review' | 'pay'

export default function Checkout() {
  const navigate = useNavigate()
  const { user, emailVerified } = useAuth()
  const draft = useBookingStore((s) => s.draft)
  const clearDraft = useBookingStore((s) => s.clearDraft)

  const [acceptRules, setAcceptRules] = useState(false)
  const [acceptContract, setAcceptContract] = useState(false)
  const [contractRead, setContractRead] = useState(false)
  const [contractOpen, setContractOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [phase, setPhase] = useState<Phase>('review')
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [bookingId, setBookingId] = useState<string | null>(null)
  const [payError, setPayError] = useState<string | null>(null)

  // Dados para pré-visualizar o contrato completo antes do aceite.
  const { data: preview } = useAsync(async () => {
    if (!draft) return null
    const [template, hostUser] = await Promise.all([
      api.contracts.getTemplate(draft.space.hostId),
      api.users.getById(draft.space.hostId),
    ])
    return { template, hostUser }
  }, [draft?.space.id])

  // Não redireciona quando o draft foi limpo logo após confirmar.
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

  const canContinue = acceptRules && acceptContract && !submitting

  const openContract = () => {
    setContractRead(true)
    setContractOpen(true)
  }

  const goToConfirmation = (id: string) => {
    setSubmitted(true)
    clearDraft()
    navigate(`/confirmacao/${id}`, { replace: true })
  }

  // Cria a reserva (PENDING) e decide o meio de pagamento.
  const proceed = async () => {
    setSubmitting(true)
    setPayError(null)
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
        // A reserva nasce PENDING e só é confirmada quando o pagamento é
        // aprovado (webhook do Mercado Pago). Nunca confirma no clique.
        requiresPayment: true,
      })
      setBookingId(booking.id)

      if (isMercadoPagoConfigured()) {
        // Checkout Transparente (embutido): busca a public key do anfitrião.
        let pk: string | null = null
        try {
          pk = await getCheckoutPublicKey(booking.id)
        } catch {
          pk = null
        }
        if (pk) {
          setPublicKey(pk)
          setPhase('pay')
          // No mobile, os campos de pagamento ficam no topo: rola para cima para
          // o usuário ver o formulário do cartão/Pix em vez do resumo.
          window.scrollTo({ top: 0, behavior: 'smooth' })
          return
        }
        // Sem public key (anfitrião não conectou): tenta o Checkout Pro.
        try {
          const initPoint = await createCheckoutPreference(booking.id)
          setSubmitted(true)
          clearDraft()
          window.location.href = initPoint
          return
        } catch (err) {
          console.warn('Mercado Pago indisponível, seguindo para confirmação:', err)
        }
      }
      // Ambiente sem Mercado Pago (demo/local): confirma e segue. O aceite do
      // contrato no checkout equivale à assinatura do cliente.
      if (booking.contractId) {
        try {
          await api.contracts.sign(booking.contractId, 'CLIENT')
        } catch {
          /* não bloqueia a confirmação */
        }
      }
      void sendBookingConfirmation(booking.id)
      goToConfirmation(booking.id)
    } catch (e) {
      const raw = e instanceof Error ? e.message : ''
      setPayError(
        raw.includes('EMAIL_NOT_VERIFIED')
          ? 'Confirme seu e-mail para concluir a reserva.'
          : raw || 'Não foi possível iniciar o pagamento.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container-page py-8">
      <h1 className="text-2xl sm:text-3xl">Finalizar reserva</h1>

      <div className="mt-6 flex flex-col gap-8 lg:flex-row">
        {/* Coluna de conteúdo (muda conforme a fase) */}
        <div className="min-w-0 flex-1 space-y-8">
          {phase === 'review' && (
            <>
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
            </>
          )}

          {phase === 'pay' && publicKey && bookingId && (
            <BookingPayment
              bookingId={bookingId}
              amount={breakdown.total}
              publicKey={publicKey}
              payerEmail={user?.email ?? ''}
              onApproved={() => goToConfirmation(bookingId)}
            />
          )}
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

                {phase === 'review' && (
                  <>
                    {payError && (
                      <p className="mt-4 rounded-input bg-error/10 px-3 py-2 text-sm text-error">{payError}</p>
                    )}
                    {!emailVerified ? (
                      <div className="mt-5">
                        <EmailVerificationCard reason="Confirme seu e-mail para concluir a reserva. Você só faz isto uma vez." />
                      </div>
                    ) : (
                      <Button fullWidth size="lg" className="mt-5" disabled={!canContinue} loading={submitting} onClick={proceed}>
                        <Lock className="h-4 w-4" /> Continuar para o pagamento
                      </Button>
                    )}
                  </>
                )}
                <p className="mt-2 text-center text-xs text-content-muted">
                  + caução de {formatBRL(space.depositAmount)} (pré-autorizada)
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal open={contractOpen} onClose={() => setContractOpen(false)} title="Contrato de locação" className="max-w-3xl">
        <div className="no-scrollbar max-h-[70vh] overflow-auto">
          <ContractDocument
            contract={previewContract}
            booking={previewBooking}
            space={space}
            template={preview?.template ?? null}
          />
          {/* Botão de aceite só no FIM do documento (aparece após ler/rolar). */}
          <div className="flex justify-end px-8 pb-6 sm:px-12">
            <Button
              onClick={() => {
                setAcceptContract(true)
                setContractOpen(false)
              }}
            >
              Li e aceito o contrato
            </Button>
          </div>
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
  void muted
  return (
    <div className="flex justify-between">
      <span className="text-content-muted">{label}</span>
      <span className="text-content">{value}</span>
    </div>
  )
}
