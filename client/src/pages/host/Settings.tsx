import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Info, Link2, Unlink, Wallet } from 'lucide-react'
import { Badge, Button, Input, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { isMercadoPagoConfigured, startMercadoPagoConnect } from '@/lib/payments'
import { PLATFORM_FEE_RATE } from '@/utils/constants'

export default function Settings() {
  const { user, updateProfile } = useAuth()
  const hostId = user?.id ?? ''
  const [params] = useSearchParams()
  const [saved, setSaved] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  // Fallback de demo quando o MP não está configurado (sem client_id/Edge Functions)
  const [simConnected, setSimConnected] = useState(false)

  // Perfil público (nome/e-mail de contato) — persiste no usuário.
  const [pub, setPub] = useState({ name: user?.name ?? '', email: user?.email ?? '' })

  const { data: profile, loading } = useAsync(() => api.host.profile(hostId), [hostId])

  const savePublicProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await updateProfile({ name: pub.name, email: pub.email })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSavingProfile(false)
    }
  }

  const mpReturn = params.get('mp') // 'connected' | 'erro'
  const realConfigured = isMercadoPagoConfigured()
  const connected = realConfigured ? !!profile?.mpCollectorId : simConnected
  const collectorId = profile?.mpCollectorId ?? (simConnected ? '123456789' : '')

  const [connecting, setConnecting] = useState(false)
  const connect = async () => {
    if (!realConfigured) {
      setSimConnected(true) // demo sem credenciais
      return
    }
    setConnecting(true)
    try {
      await startMercadoPagoConnect() // redireciona ao MP (state assinado)
    } catch {
      setConnecting(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl">Configurações</h1>
      <p className="text-content-muted">Recebimentos via Mercado Pago e preferências de anfitrião.</p>

      {mpReturn === 'connected' && (
        <p className="mt-4 rounded-input bg-success/10 px-3 py-2 text-sm text-success">
          Conta Mercado Pago conectada com sucesso!
        </p>
      )}
      {mpReturn === 'erro' && (
        <p className="mt-4 rounded-input bg-error/10 px-3 py-2 text-sm text-error">
          Não foi possível conectar a conta Mercado Pago. Tente novamente.
        </p>
      )}

      <form className="mt-6 space-y-8" onSubmit={savePublicProfile}>
        {/* Mercado Pago — split de pagamento */}
        <section className="rounded-card border border-line bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg">
              <Wallet className="h-5 w-5 text-accent" /> Recebimento — Mercado Pago
            </h2>
            {connected ? (
              <Badge tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Conta conectada
              </Badge>
            ) : (
              <Badge tone="neutral">Não conectada</Badge>
            )}
          </div>

          <div className="mt-3 flex gap-2 rounded-input bg-surface-alt px-3 py-2.5 text-sm text-content-muted">
            <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
            <p>
              O pagamento é processado pelo Mercado Pago e dividido automaticamente: a taxa de
              serviço da plataforma ({(PLATFORM_FEE_RATE * 100).toFixed(0)}%) vai para a EspaçoAI e
              o valor do aluguel é creditado direto na sua conta. Conecte sua conta para receber.
            </p>
          </div>

          {loading ? (
            <Skeleton className="mt-4 h-10 w-56" />
          ) : !connected ? (
            <Button type="button" className="mt-4" loading={connecting} onClick={() => void connect()}>
              <Link2 className="h-4 w-4" /> Conectar com Mercado Pago
            </Button>
          ) : (
            <div className="mt-4 space-y-3">
              <Input label="ID da conta (collector_id)" value={collectorId} readOnly disabled />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Taxa de serviço da plataforma"
                  value={`${(PLATFORM_FEE_RATE * 100).toFixed(0)}% (retida no split)`}
                  readOnly
                  disabled
                />
                <Input label="Você recebe" value={`${(100 - PLATFORM_FEE_RATE * 100).toFixed(0)}% do aluguel`} readOnly disabled />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSimConnected(false)} disabled={realConfigured}>
                <Unlink className="h-4 w-4" /> Desconectar conta
              </Button>
              {realConfigured && (
                <p className="text-xs text-content-muted">
                  Para desconectar, remova a autorização no painel do Mercado Pago.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Perfil público */}
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="mb-4 text-lg">Perfil público</h2>
          <div className="space-y-3">
            <Input
              label="Nome de exibição"
              value={pub.name}
              onChange={(e) => setPub({ ...pub, name: e.target.value })}
            />
            <Input
              label="E-mail de contato"
              type="email"
              value={pub.email}
              onChange={(e) => setPub({ ...pub, email: e.target.value })}
            />
            <Input label="CPF / CNPJ" value={profile?.cpfCnpj ?? ''} readOnly disabled />
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" loading={savingProfile}>Salvar configurações</Button>
          {saved && <span className="text-sm text-success">Configurações salvas!</span>}
        </div>
      </form>
    </div>
  )
}
