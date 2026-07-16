import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Info, Link2, Lock, Unlink, Wallet } from 'lucide-react'
import type { CancellationPolicy, HostBookingPrefs, HostNotificationPrefs } from '@/types'
import { Avatar, Badge, Button, Checkbox, Input, Select, Skeleton, Tabs, Textarea } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { isMercadoPagoConfigured, startMercadoPagoConnect } from '@/lib/payments'
import { CANCELLATION_POLICY_LABELS } from '@/utils/constants'
import { getPlatformFeeRate } from '@/utils/platformFee'
import { isValidDocument, maskCNPJ, maskCPF, maskPhone } from '@/utils/format'

type TabKey = 'perfil' | 'recebimento' | 'fiscal' | 'notificacoes' | 'reservas' | 'seguranca'

const TABS: { value: TabKey; label: string }[] = [
  { value: 'perfil', label: 'Perfil' },
  { value: 'recebimento', label: 'Recebimento' },
  { value: 'fiscal', label: 'Dados fiscais' },
  { value: 'notificacoes', label: 'Notificações' },
  { value: 'reservas', label: 'Reservas' },
  { value: 'seguranca', label: 'Segurança' },
]

const DEFAULT_NOTIF: HostNotificationPrefs = { bookings: true, messages: true, reminders: true, news: false }
const DEFAULT_BOOKING: HostBookingPrefs = { autoApprove: false, minNoticeDays: 1, defaultCancellationPolicy: 'MODERATE' }

const POLICY_OPTIONS = (Object.keys(CANCELLATION_POLICY_LABELS) as CancellationPolicy[]).map((p) => ({
  value: p,
  label: CANCELLATION_POLICY_LABELS[p],
}))

type Form = {
  name: string
  email: string
  bio: string
  phone: string
  whatsapp: string
  personType: 'PF' | 'PJ'
  cpfCnpj: string
  companyName: string
  notif: HostNotificationPrefs
  booking: HostBookingPrefs
}

export default function Settings() {
  const { user, updateProfile } = useAuth()
  const hostId = user?.id ?? ''
  const [params] = useSearchParams()
  const [active, setActive] = useState<TabKey>('perfil')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [simConnected, setSimConnected] = useState(false)

  const { data: profile, loading } = useAsync(() => api.host.profile(hostId), [hostId])

  const [form, setForm] = useState<Form>({
    name: '',
    email: '',
    bio: '',
    phone: '',
    whatsapp: '',
    personType: 'PF',
    cpfCnpj: '',
    companyName: '',
    notif: DEFAULT_NOTIF,
    booking: DEFAULT_BOOKING,
  })

  useEffect(() => {
    if (!user) return
    setForm((f) => ({
      ...f,
      name: user.name,
      email: user.email,
      bio: profile?.bio ?? f.bio,
      phone: profile?.phone ?? user.phone ?? f.phone,
      whatsapp: profile?.whatsapp ?? f.whatsapp,
      personType: profile?.personType ?? profile?.bankInfo.personType ?? f.personType,
      cpfCnpj: profile?.cpfCnpj ?? f.cpfCnpj,
      companyName: profile?.companyName ?? f.companyName,
      notif: profile?.notificationPrefs ?? DEFAULT_NOTIF,
      booking: profile?.bookingPrefs ?? DEFAULT_BOOKING,
    }))
  }, [user, profile])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (form.cpfCnpj && !isValidDocument(form.cpfCnpj, form.personType)) {
      setError(form.personType === 'PJ' ? 'CNPJ inválido — confira em Dados fiscais.' : 'CPF inválido — confira em Dados fiscais.')
      setActive('fiscal')
      return
    }
    setSaving(true)
    try {
      await updateProfile({ name: form.name, email: form.email })
      // Upsert: cria o perfil de anfitrião se ainda não existir.
      await api.host.updateProfile(hostId, {
        bio: form.bio,
        phone: form.phone,
        whatsapp: form.whatsapp,
        personType: form.personType,
        cpfCnpj: form.cpfCnpj,
        companyName: form.companyName,
        notificationPrefs: form.notif,
        bookingPrefs: form.booking,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  // Mercado Pago
  const mpReturn = params.get('mp')
  const realConfigured = isMercadoPagoConfigured()
  const connected = realConfigured ? !!profile?.mpCollectorId : simConnected
  const collectorId = profile?.mpCollectorId ?? (simConnected ? '123456789' : '')
  const feePercent = (getPlatformFeeRate() * 100).toFixed(0)
  const [connecting, setConnecting] = useState(false)
  const connect = async () => {
    if (!realConfigured) {
      setSimConnected(true)
      return
    }
    setConnecting(true)
    try {
      await startMercadoPagoConnect()
    } catch {
      setConnecting(false)
    }
  }

  if (loading) return <Skeleton className="h-96" />

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl">Configurações</h1>
      <p className="text-content-muted">Gerencie seu perfil, recebimentos e preferências de anfitrião.</p>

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

      <Tabs className="mt-6" tabs={TABS} active={active} onChange={(v) => setActive(v as TabKey)} />

      {active === 'seguranca' ? (
        <SecuritySection />
      ) : (
        <form className="mt-6 space-y-6" onSubmit={saveAll}>
          {active === 'perfil' && (
            <section className="rounded-card border border-line bg-white p-5">
              <h2 className="mb-4 text-lg">Perfil público</h2>
              <div className="mb-4 flex items-center gap-3">
                <Avatar name={form.name} src={user?.avatar} size="lg" />
                <div className="text-sm text-content-muted">
                  Estas informações aparecem para os clientes no seu perfil e nos anúncios.
                </div>
              </div>
              <div className="space-y-3">
                <Input label="Nome de exibição" value={form.name} onChange={(e) => set('name', e.target.value)} />
                <div>
                  <Textarea
                    label="Bio"
                    rows={3}
                    value={form.bio}
                    onChange={(e) => set('bio', e.target.value)}
                  />
                  <p className="mt-1 text-xs text-content-muted">
                    Conte sua experiência com eventos — ajuda a transmitir confiança.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="E-mail de contato"
                    type="email"
                    value={form.email}
                    onChange={(e) => set('email', e.target.value)}
                  />
                  <Input
                    label="Telefone"
                    placeholder="(00) 00000-0000"
                    value={form.phone}
                    onChange={(e) => set('phone', maskPhone(e.target.value))}
                  />
                </div>
                <Input
                  label="WhatsApp"
                  placeholder="(00) 00000-0000"
                  hint="Usado para contato rápido com os clientes."
                  value={form.whatsapp}
                  onChange={(e) => set('whatsapp', maskPhone(e.target.value))}
                />
              </div>
            </section>
          )}

          {active === 'recebimento' && (
            <section className="rounded-card border border-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                  serviço da plataforma ({feePercent}%) vai para a EspaçoAI e o valor do aluguel é
                  creditado direto na sua conta. Conecte sua conta para receber.
                </p>
              </div>

              {!connected ? (
                <Button type="button" className="mt-4" loading={connecting} onClick={() => void connect()}>
                  <Link2 className="h-4 w-4" /> Conectar com Mercado Pago
                </Button>
              ) : (
                <div className="mt-4 space-y-3">
                  <Input label="ID da conta (collector_id)" value={collectorId} readOnly disabled />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input label="Taxa de serviço da plataforma" value={`${feePercent}% (retida no split)`} readOnly disabled />
                    <Input label="Você recebe" value={`${100 - Number(feePercent)}% do aluguel`} readOnly disabled />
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
          )}

          {active === 'fiscal' && (
            <section className="rounded-card border border-line bg-white p-5">
              <h2 className="mb-4 text-lg">Dados fiscais</h2>
              <div className="space-y-3">
                <Select
                  label="Tipo de pessoa"
                  options={[
                    { value: 'PF', label: 'Pessoa física' },
                    { value: 'PJ', label: 'Pessoa jurídica' },
                  ]}
                  value={form.personType}
                  onChange={(e) => set('personType', e.target.value as 'PF' | 'PJ')}
                />
                <Input
                  label={form.personType === 'PJ' ? 'CNPJ' : 'CPF'}
                  placeholder={form.personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                  value={form.cpfCnpj}
                  onChange={(e) =>
                    set('cpfCnpj', form.personType === 'PJ' ? maskCNPJ(e.target.value) : maskCPF(e.target.value))
                  }
                />
                {form.personType === 'PJ' && (
                  <Input
                    label="Razão social"
                    value={form.companyName}
                    onChange={(e) => set('companyName', e.target.value)}
                  />
                )}
              </div>
            </section>
          )}

          {active === 'notificacoes' && (
            <section className="rounded-card border border-line bg-white p-5">
              <h2 className="mb-1 text-lg">Notificações</h2>
              <p className="mb-4 text-sm text-content-muted">Escolha quando quer ser avisado.</p>
              <div className="space-y-3">
                <Checkbox
                  label="Novas reservas e cancelamentos"
                  checked={form.notif.bookings}
                  onChange={(e) => set('notif', { ...form.notif, bookings: e.target.checked })}
                />
                <Checkbox
                  label="Mensagens de clientes"
                  checked={form.notif.messages}
                  onChange={(e) => set('notif', { ...form.notif, messages: e.target.checked })}
                />
                <Checkbox
                  label="Lembretes de eventos próximos"
                  checked={form.notif.reminders}
                  onChange={(e) => set('notif', { ...form.notif, reminders: e.target.checked })}
                />
                <Checkbox
                  label="Novidades e dicas da EspaçoAI"
                  checked={form.notif.news}
                  onChange={(e) => set('notif', { ...form.notif, news: e.target.checked })}
                />
              </div>
            </section>
          )}

          {active === 'reservas' && (
            <section className="rounded-card border border-line bg-white p-5">
              <h2 className="mb-4 text-lg">Preferências de reserva</h2>
              <div className="space-y-4">
                <div>
                  <Checkbox
                    label="Aprovar reservas automaticamente"
                    checked={form.booking.autoApprove}
                    onChange={(e) => set('booking', { ...form.booking, autoApprove: e.target.checked })}
                  />
                  <p className="ml-7 mt-1 text-xs text-content-muted">
                    Se desmarcado, cada reserva aguarda sua aprovação manual.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Antecedência mínima (dias)"
                    type="number"
                    min={0}
                    value={String(form.booking.minNoticeDays)}
                    onChange={(e) => set('booking', { ...form.booking, minNoticeDays: Number(e.target.value) || 0 })}
                  />
                  <Select
                    label="Política de cancelamento padrão"
                    options={POLICY_OPTIONS}
                    value={form.booking.defaultCancellationPolicy}
                    onChange={(e) =>
                      set('booking', { ...form.booking, defaultCancellationPolicy: e.target.value as CancellationPolicy })
                    }
                  />
                </div>
              </div>
            </section>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" loading={saving}>Salvar configurações</Button>
            {saved && <span className="text-sm text-success">Configurações salvas!</span>}
            {error && <span className="text-sm text-error">{error}</span>}
          </div>
        </form>
      )}
    </div>
  )
}

function SecuritySection() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (next.length < 8) {
      setMsg({ tone: 'error', text: 'A nova senha deve ter ao menos 8 caracteres.' })
      return
    }
    if (next !== confirm) {
      setMsg({ tone: 'error', text: 'A confirmação não corresponde à nova senha.' })
      return
    }
    setSaving(true)
    try {
      await api.auth.changePassword(current, next)
      setMsg({ tone: 'success', text: 'Senha alterada com sucesso!' })
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível alterar a senha.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mt-6" onSubmit={submit}>
      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="flex items-center gap-2 text-lg">
          <Lock className="h-5 w-5 text-accent" /> Alterar senha
        </h2>
        <div className="mt-4 space-y-3">
          <Input label="Senha atual" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input label="Nova senha" type="password" value={next} onChange={(e) => setNext(e.target.value)} />
          <Input label="Confirmar nova senha" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {msg && (
          <p className={`mt-3 text-sm ${msg.tone === 'success' ? 'text-success' : 'text-error'}`}>{msg.text}</p>
        )}
        <Button type="submit" className="mt-4" loading={saving}>
          Alterar senha
        </Button>
      </section>
    </form>
  )
}
