import { useState } from 'react'
import { CheckCircle2, Info, Link2, Unlink, Wallet } from 'lucide-react'
import { Badge, Button, Input } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { PLATFORM_FEE_RATE } from '@/utils/constants'

export default function Settings() {
  const { user } = useAuth()
  const [saved, setSaved] = useState(false)

  // Estado da conexão Mercado Pago (split marketplace). Na integração real, o
  // "Conectar" abre o fluxo OAuth do MP; ao retornar, preenchemos collector_id/e-mail
  // e o backend guarda o access_token do vendedor para criar pagamentos com marketplace_fee.
  const [mpConnected, setMpConnected] = useState(false)
  const [collectorId, setCollectorId] = useState('')
  const [mpEmail, setMpEmail] = useState('')

  const connectMercadoPago = () => {
    // Placeholder do OAuth — simula o retorno da autorização do vendedor.
    setMpConnected(true)
    setCollectorId('123456789')
    setMpEmail(user?.email ?? 'sua-conta@mercadopago.com')
  }

  const disconnect = () => {
    setMpConnected(false)
    setCollectorId('')
    setMpEmail('')
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl">Configurações</h1>
      <p className="text-content-muted">Recebimentos via Mercado Pago e preferências de anfitrião.</p>

      <form
        className="mt-6 space-y-8"
        onSubmit={(e) => {
          e.preventDefault()
          setSaved(true)
          setTimeout(() => setSaved(false), 2500)
        }}
      >
        {/* Mercado Pago — split de pagamento */}
        <section className="rounded-card border border-line bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-accent" /> Recebimento — Mercado Pago
            </h2>
            {mpConnected ? (
              <Badge tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Conta conectada
              </Badge>
            ) : (
              <Badge tone="neutral">Não conectada</Badge>
            )}
          </div>

          {/* Explicação do split */}
          <div className="mt-3 flex gap-2 rounded-input bg-surface-alt px-3 py-2.5 text-sm text-content-muted">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
            <p>
              O pagamento é processado pelo Mercado Pago e dividido automaticamente: a taxa de
              serviço da plataforma vai para a EspaçoAI e o valor do aluguel é creditado direto na
              sua conta Mercado Pago. Conecte sua conta para começar a receber.
            </p>
          </div>

          {!mpConnected ? (
            <Button type="button" className="mt-4" onClick={connectMercadoPago}>
              <Link2 className="h-4 w-4" /> Conectar com Mercado Pago
            </Button>
          ) : (
            <div className="mt-4 space-y-3">
              <Input
                label="ID da conta (collector_id)"
                value={collectorId}
                onChange={(e) => setCollectorId(e.target.value)}
                hint="Identificador do vendedor no Mercado Pago, obtido na autorização."
              />
              <Input
                label="E-mail da conta Mercado Pago"
                type="email"
                value={mpEmail}
                onChange={(e) => setMpEmail(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Taxa de serviço da plataforma"
                  value={`${(PLATFORM_FEE_RATE * 100).toFixed(0)}% (retida no split)`}
                  readOnly
                  disabled
                />
                <Input label="Você recebe" value={`${(100 - PLATFORM_FEE_RATE * 100).toFixed(0)}% do aluguel`} readOnly disabled />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={disconnect}>
                <Unlink className="h-4 w-4" /> Desconectar conta
              </Button>
            </div>
          )}
        </section>

        {/* Perfil público */}
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="mb-4 text-lg">Perfil público</h2>
          <div className="space-y-3">
            <Input label="Nome de exibição" defaultValue={user?.name} />
            <Input label="E-mail de contato" type="email" defaultValue={user?.email} />
            <Input label="CPF / CNPJ" defaultValue="12.345.678/0001-90" />
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit">Salvar configurações</Button>
          {saved && <span className="text-sm text-success">Configurações salvas!</span>}
        </div>
      </form>
    </div>
  )
}
