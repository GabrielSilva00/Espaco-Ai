import { useEffect, useState } from 'react'
import { initMercadoPago, Payment } from '@mercadopago/sdk-react'
import type { ProcessPaymentResult } from '@/lib/payments'

interface MercadoPagoBrickProps {
  /** Public key do anfitrião (mesma conta que processa o pagamento). */
  publicKey: string
  /** Valor total a cobrar. */
  amount: number
  /** E-mail do usuário cadastrado (pagador). Necessário para o Brick montar o
   *  formulário de cartão/parcelas e para o Pix gerar o QR Code. */
  payerEmail: string
  /** Recebe o formData do Brick (token do cartão já gerado no navegador). */
  onSubmit: (formData: {
    token?: string
    installments?: number
    payment_method_id: string
    issuer_id?: string
    payer?: unknown
  }) => Promise<ProcessPaymentResult>
  /** Chamado após um pagamento processado com sucesso pelo backend. */
  onProcessed: (result: ProcessPaymentResult) => void
  onError?: (message: string) => void
}

// Garante uma única inicialização do SDK por public key.
let initializedFor: string | null = null

/**
 * Payment Brick do Mercado Pago (Checkout Transparente). Os campos do cartão
 * são iframes hospedados pelo MP — o número/CVV NUNCA passam pelo nosso código.
 * Parcelamento limitado a 3x (também validado no servidor).
 */
export function MercadoPagoBrick({ publicKey, amount, payerEmail, onSubmit, onProcessed, onError }: MercadoPagoBrickProps) {
  const [ready, setReady] = useState(initializedFor === publicKey)

  useEffect(() => {
    if (initializedFor !== publicKey) {
      initMercadoPago(publicKey, { locale: 'pt-BR' })
      initializedFor = publicKey
    }
    setReady(true)
  }, [publicKey])

  if (!ready) return null

  return (
    <Payment
      // O e-mail do pagador é obrigatório para o Brick calcular parcelas do
      // cartão e para o Pix gerar o QR Code.
      initialization={{ amount, payer: { email: payerEmail } }}
      customization={{
        paymentMethods: {
          creditCard: 'all',
          bankTransfer: 'all', // Pix
          maxInstallments: 3,
        },
      }}
      onSubmit={async ({ formData }) => {
        const result = await onSubmit(formData as never)
        onProcessed(result)
      }}
      onError={(err) => onError?.(err?.message ?? 'Erro no formulário de pagamento.')}
    />
  )
}
