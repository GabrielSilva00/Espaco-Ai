import { useState } from 'react'
import { CheckCircle2, Copy, CreditCard, Lock, QrCode } from 'lucide-react'
import { Button } from '@/components/ui'
import { MercadoPagoBrick } from '@/components/shared/MercadoPagoBrick'
import { processPayment, type ProcessPaymentResult } from '@/lib/payments'

interface PixData {
  qrCode: string
  qrCodeBase64: string | null
  ticketUrl: string | null
}

interface BookingPaymentProps {
  /** Reserva (PENDING) a ser paga. */
  bookingId: string
  /** Valor total a cobrar. */
  amount: number
  /** Public key do anfitrião (Checkout Transparente). */
  publicKey: string
  /** E-mail do usuário cadastrado (pagador). */
  payerEmail: string
  /** Chamado quando o pagamento é aprovado (cartão) ou o cliente segue via Pix. */
  onApproved: () => void
}

/**
 * Fase de pagamento embutida (Checkout Transparente do Mercado Pago). Monta o
 * Payment Brick e, quando o meio for Pix, exibe o QR Code / copia-e-cola.
 * Reutilizado tanto no checkout de uma nova reserva quanto ao retomar o
 * pagamento de uma reserva pendente.
 */
export function BookingPayment({ bookingId, amount, publicKey, payerEmail, onApproved }: BookingPaymentProps) {
  const [pix, setPix] = useState<PixData | null>(null)
  const [payError, setPayError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const handleProcessed = (result: ProcessPaymentResult) => {
    if (result.qr_code) {
      // Pix: mostra o QR Code / copia-e-cola na própria página.
      setPix({ qrCode: result.qr_code, qrCodeBase64: result.qr_code_base64 ?? null, ticketUrl: result.ticket_url ?? null })
      return
    }
    if (result.status === 'approved') {
      onApproved()
      return
    }
    // Recusado / pendente sem Pix: informa e mantém na tela de pagamento.
    setPayError(
      result.status === 'rejected'
        ? 'Pagamento recusado. Verifique os dados do cartão ou tente outro meio.'
        : 'Pagamento em processamento. Você será avisado assim que for aprovado.',
    )
  }

  const copyPix = async () => {
    if (!pix) return
    try {
      await navigator.clipboard.writeText(pix.qrCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard indisponível */
    }
  }

  if (pix) {
    return (
      <Card title="Pague com Pix" icon={<QrCode className="h-5 w-5" />}>
        <div className="flex flex-col items-center gap-4 text-center">
          {pix.qrCodeBase64 ? (
            <img
              src={`data:image/png;base64,${pix.qrCodeBase64}`}
              alt="QR Code Pix"
              className="h-56 w-56 rounded-card border border-line"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-card border border-line text-content-muted">
              <QrCode className="h-16 w-16" />
            </div>
          )}
          <p className="text-sm text-content-muted">
            Escaneie o QR Code no app do seu banco ou copie o código abaixo. A reserva é
            confirmada automaticamente após a compensação (segundos).
          </p>
          <div className="flex w-full items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-input border border-line bg-surface-alt px-3 py-2 text-left text-xs">
              {pix.qrCode}
            </code>
            <Button variant="secondary" size="sm" onClick={copyPix}>
              {copied ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <Button fullWidth className="mt-2" onClick={onApproved}>
            Já paguei, acompanhar reserva
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card title="Pagamento" icon={<CreditCard className="h-5 w-5" />}>
      <p className="mb-4 flex items-center gap-2 text-sm text-content-muted">
        <Lock className="h-4 w-4 text-success" />
        Pagamento seguro processado pelo Mercado Pago. Os dados do seu cartão são
        criptografados e não passam pela GFespaço.
      </p>
      {payError && (
        <p role="alert" className="mb-3 rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">{payError}</p>
      )}
      <MercadoPagoBrick
        publicKey={publicKey}
        amount={amount}
        payerEmail={payerEmail}
        onSubmit={(formData) => processPayment(bookingId, formData)}
        onProcessed={handleProcessed}
        onError={(m) => setPayError(m)}
      />
    </Card>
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
