import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Check, Circle, FileText, Lock, ShieldCheck, X } from 'lucide-react'
import type { Booking, Contract } from '@/types'
import { Alert, Button, Card, Checkbox, Img, Modal, PageHeader, Stepper, SummaryRow } from '@/components/ui'
import { PriceSummary } from '@/components/shared/PriceSummary'
import { ContractDocument } from '@/components/shared/ContractDocument'
import { BookingPayment } from '@/components/shared/BookingPayment'
import { EmailVerificationCard } from '@/components/shared/EmailVerificationCard'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useBookingStore } from '@/stores/bookingStore'
import { computeRangeBreakdown, datesInRange, previousDay } from '@/utils/pricing'
import { cn } from '@/utils/cn'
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
    // Reserva já criada numa tentativa anterior (pagamento falhou): não cria outra,
    // leva para a tela de pagamento dessa reserva.
    if (bookingId) {
      setSubmitted(true)
      clearDraft()
      navigate(`/minhas-reservas/${bookingId}/pagar`)
      return
    }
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
          // Em produção NUNCA seguir para a confirmação sem pagamento: a reserva fica
          // PENDENTE em "Minhas reservas" e o cliente tenta pagar de novo por lá.
          console.warn('Mercado Pago indisponível:', err)
          setPayError(
            'Não foi possível iniciar o pagamento agora. Sua reserva ficou salva em "Minhas reservas" como aguardando pagamento: tente pagar por lá em alguns minutos.',
          )
          return
        }
      }
      // Só chega aqui sem Mercado Pago configurado (demo/local): confirma e segue. O aceite do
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

  // O que falta para liberar o botão — mostrado ao usuário em vez de um botão "mudo" desabilitado.
  const requirements = [
    { done: acceptRules, label: 'Aceitar as regras da casa' },
    { done: contractRead, label: 'Ler o contrato' },
    { done: acceptContract, label: 'Aceitar o contrato' },
  ]
  const pending = requirements.filter((r) => !r.done).length

  const cta =
    phase === 'review' && emailVerified ? (
      <Button fullWidth size="lg" disabled={!canContinue} loading={submitting} onClick={proceed}>
        <Lock className="h-4 w-4" aria-hidden /> Continuar para o pagamento
      </Button>
    ) : null

  return (
    <div className="container-page pb-40 pt-6 sm:pt-8 lg:pb-16">
      <PageHeader
        title={phase === 'review' ? 'Revise e confirme' : 'Pagamento'}
        back={phase === 'review' ? { to: `/espaco/${space.slug ?? space.id}`, label: space.name } : undefined}
        actions={<Stepper steps={['Revisão', 'Pagamento', 'Confirmação']} current={phase === 'review' ? 0 : 1} />}
      />

      <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:gap-12">
        {/* Coluna de conteúdo (muda conforme a fase) */}
        <div className="min-w-0 flex-1 space-y-6">
          {phase === 'review' && (
            <>
              <Card
                title={
                  <span className="flex items-center gap-2">
                    <StepBadge done={acceptRules} n={1} /> Regras da casa
                  </span>
                }
              >
                <ul className="mb-5 space-y-2">
                  {space.rules.map((r) => (
                    <li key={r.id} className="flex items-start gap-2.5">
                      {r.isAllowed ? (
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" aria-label="Permitido" />
                      ) : (
                        <X className="mt-0.5 h-4 w-4 flex-shrink-0 text-error" aria-label="Não permitido" />
                      )}
                      <span className={r.isAllowed ? 'text-content' : 'text-content-muted'}>{r.description}</span>
                    </li>
                  ))}
                </ul>
                <Checkbox
                  label="Li e aceito as regras da casa deste espaço"
                  checked={acceptRules}
                  onChange={(e) => setAcceptRules(e.target.checked)}
                />
              </Card>

              <Card
                title={
                  <span className="flex items-center gap-2">
                    <StepBadge done={acceptContract} n={2} /> Contrato de locação
                  </span>
                }
              >
                <p className="text-content-muted">
                  Ao confirmar, o contrato é gerado no seu nome (<strong className="text-content">{user?.name}</strong>) e
                  enviado para o seu e-mail junto com a confirmação da reserva.
                </p>
                <Button variant="secondary" className="mt-4" onClick={openContract}>
                  <FileText className="h-4 w-4" aria-hidden />
                  {contractRead ? 'Abrir contrato novamente' : 'Ler contrato completo'}
                </Button>
                <div className="mt-5">
                  <Checkbox
                    label="Li e aceito o contrato de locação"
                    checked={acceptContract}
                    disabled={!contractRead}
                    onChange={(e) => setAcceptContract(e.target.checked)}
                  />
                  {!contractRead && (
                    <p className="ml-[30px] mt-1 text-sm text-content-muted">Abra o contrato para liberar o aceite.</p>
                  )}
                </div>
              </Card>

              {space.depositAmount > 0 && (
                <Alert tone="info" title={`Caução de ${formatBRL(space.depositAmount)}`}>
                  Valor pré-autorizado como garantia contra danos. Não é cobrado se o espaço for devolvido nas mesmas condições.
                </Alert>
              )}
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
        <aside className="lg:w-[380px] lg:flex-shrink-0" aria-label="Resumo da reserva">
          <div className="lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-card border border-line bg-white">
              <div className="flex gap-4 border-b border-line p-5">
                <Img
                  src={space.photos[0]?.url}
                  alt=""
                  fallbackSeed={space.id}
                  className="h-20 w-24 flex-shrink-0 rounded-input"
                />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold leading-snug">{space.name}</h2>
                  <p className="text-sm text-content-muted">
                    {space.city}, {space.state}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 border-b border-line p-5">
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
                {checkInLabel && <SummaryRow label="Entrada" value={checkInLabel} />}
                {checkOutLabel && <SummaryRow label="Saída" value={checkOutLabel} />}
                <SummaryRow label="Convidados" value={String(draft.guestsCount)} />
              </div>
              <div className="p-5">
                <PriceSummary breakdown={breakdown} addons={addons} dayCount={dayCount} date={draft.date} />

                {phase === 'review' && (
                  <div className="mt-5 space-y-4">
                    {payError && <Alert tone="error">{payError}</Alert>}
                    {!emailVerified ? (
                      <EmailVerificationCard reason="Confirme seu e-mail para concluir a reserva. Você só faz isto uma vez." />
                    ) : (
                      <>
                        {pending > 0 && (
                          <ul className="space-y-1.5" aria-label="Para continuar">
                            {requirements.map((r) => (
                              <li
                                key={r.label}
                                className={cn('flex items-center gap-2 text-sm', r.done ? 'text-success' : 'text-content-muted')}
                              >
                                {r.done ? (
                                  <Check className="h-4 w-4" aria-hidden />
                                ) : (
                                  <Circle className="h-4 w-4" aria-hidden />
                                )}
                                {r.label}
                                <span className="sr-only">{r.done ? '(feito)' : '(pendente)'}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="hidden lg:block">{cta}</div>
                      </>
                    )}
                  </div>
                )}
                <p className="mt-4 flex items-center justify-center gap-1.5 text-sm text-content-muted">
                  <ShieldCheck className="h-4 w-4 text-success" aria-hidden /> Pagamento seguro via Mercado Pago
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* CTA fixo no mobile (acima da tab bar): total sempre visível + ação principal */}
      {cta && (
        <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 border-t border-line bg-white px-5 py-3 shadow-bar lg:hidden">
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <span className="text-content-muted">
              {pending > 0 ? `Falta${pending > 1 ? 'm' : ''} ${pending} passo${pending > 1 ? 's' : ''}` : 'Tudo pronto'}
            </span>
            <span className="text-md font-bold">{formatBRL(breakdown.total)}</span>
          </div>
          {cta}
        </div>
      )}

      <Modal
        open={contractOpen}
        onClose={() => setContractOpen(false)}
        title="Contrato de locação"
        className="max-w-3xl"
      >
        <ContractDocument
          contract={previewContract}
          booking={previewBooking}
          space={space}
          template={preview?.template ?? null}
        />
        {/* Aceite só no FIM do documento (após ler/rolar). */}
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setContractOpen(false)}>
            Fechar
          </Button>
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

function StepBadge({ done, n }: { done: boolean; n: number }) {
  return (
    <span
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold',
        done ? 'bg-success text-white' : 'bg-surface-alt text-content-muted',
      )}
      aria-hidden
    >
      {done ? <Check className="h-4 w-4" /> : n}
    </span>
  )
}
