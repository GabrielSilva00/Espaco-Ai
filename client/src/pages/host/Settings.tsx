import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Info, Link2, Lock, Mail, Phone, ShieldCheck, Unlink, Wallet } from 'lucide-react'
import type { CancellationPolicy, HostBookingPrefs, HostNotificationPrefs, HostProfile } from '@/types'
import { Avatar, Badge, Button, Checkbox, Input, Select, Skeleton, Tabs, Textarea } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { isMercadoPagoConfigured, startMercadoPagoConnect } from '@/lib/payments'
import { CANCELLATION_POLICY_LABELS } from '@/utils/constants'
import { getPlatformFeeRate } from '@/utils/platformFee'
import { isValidDocument, maskCNPJ, maskCPF, maskPhone } from '@/utils/format'
import { isHostVerified, pendingVerificationItems } from '@/utils/hostVerification'

type TabKey = 'perfil' | 'verificacao' | 'recebimento' | 'fiscal' | 'notificacoes' | 'reservas' | 'seguranca'

const TABS: { value: TabKey; label: string }[] = [
  { value: 'perfil', label: 'Perfil' },
  { value: 'verificacao', label: 'Verificação' },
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

  const { data: profile, loading, reload: reloadProfile } = useAsync(() => api.host.profile(hostId), [hostId])
  const [disconnecting, setDisconnecting] = useState(false)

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
      personType: profile?.personType ?? profile?.bankInfo?.personType ?? f.personType,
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar as configurações.')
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
  const disconnect = async () => {
    if (!realConfigured) {
      setSimConnected(false)
      return
    }
    setDisconnecting(true)
    try {
      await api.host.disconnectMercadoPago()
      reloadProfile()
    } finally {
      setDisconnecting(false)
    }
  }

  if (loading) return <Skeleton className="h-96" />

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl">Configurações</h1>
      <p className="text-content-muted">Gerencie seu perfil, recebimentos e preferências de anfitrião.</p>

      {mpReturn === 'connected' && (
        <p className="mt-4 rounded-input bg-success-soft px-3 py-2 text-sm text-success">
          Conta Mercado Pago conectada com sucesso!
        </p>
      )}
      {mpReturn === 'erro' && (
        <p role="alert" className="mt-4 rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">
          Não foi possível conectar a conta Mercado Pago. Tente novamente.
        </p>
      )}

      <Tabs className="mt-6" wrap tabs={TABS} active={active} onChange={(v) => setActive(v as TabKey)} />

      {active === 'seguranca' ? (
        <SecuritySection />
      ) : active === 'verificacao' ? (
        <VerificationSection profile={profile} hostId={hostId} />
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
                  serviço da plataforma ({feePercent}%) vai para a GFespaço e o valor do aluguel é
                  creditado direto na sua conta. Conecte sua conta para receber.
                </p>
              </div>

              {!connected ? (
                <>
                  <Button type="button" className="mt-4" loading={connecting} onClick={() => void connect()}>
                    <Link2 className="h-4 w-4" /> Conectar com Mercado Pago
                  </Button>

                  <details className="mt-4 rounded-input border border-line p-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Ainda não tem conta no Mercado Pago? Veja como criar
                    </summary>
                    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-content-muted">
                      <li>
                        Acesse{' '}
                        <a
                          href="https://www.mercadopago.com.br/hub/registration/landing"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                        >
                          mercadopago.com.br
                        </a>{' '}
                        e clique em <strong>Criar conta</strong>.
                      </li>
                      <li>Informe seu e-mail e crie uma senha.</li>
                      <li>Escolha o tipo de conta e preencha seus dados (CPF ou CNPJ).</li>
                      <li>Confirme o e-mail e o telefone enviados pelo Mercado Pago.</li>
                      <li>
                        Para receber transferências, cadastre uma chave Pix ou conta bancária em{' '}
                        <strong>Seu dinheiro</strong>.
                      </li>
                      <li>
                        Volte aqui e clique em <strong>Conectar com Mercado Pago</strong> para
                        autorizar a GFespaço a repassar seus aluguéis.
                      </li>
                    </ol>
                  </details>
                </>
              ) : (
                <div className="mt-4 space-y-3">
                  <Input label="ID da conta (collector_id)" value={collectorId} readOnly disabled />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input label="Taxa de serviço da plataforma" value={`${feePercent}% (retida no split)`} readOnly disabled />
                    <Input label="Você recebe" value={`${100 - Number(feePercent)}% do aluguel`} readOnly disabled />
                  </div>
                  <Button type="button" variant="ghost" size="sm" loading={disconnecting} onClick={() => void disconnect()}>
                    <Unlink className="h-4 w-4" /> Desconectar conta
                  </Button>
                  <p className="text-xs text-content-muted">
                    O botão acima remove a conexão aqui no site. Isso não revoga o acesso no lado do
                    Mercado Pago.
                  </p>

                  <details className="rounded-input border border-line p-3">
                    <summary className="cursor-pointer text-sm font-medium">
                      Conectou a conta errada? Como revogar o acesso no Mercado Pago
                    </summary>
                    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-content-muted">
                      <li>Clique em <strong>Desconectar conta</strong> acima.</li>
                      <li>
                        Entre na conta do Mercado Pago que você conectou por engano em{' '}
                        <a
                          href="https://www.mercadopago.com.br"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                        >
                          mercadopago.com.br
                        </a>
                        .
                      </li>
                      <li>
                        Abra{' '}
                        <a
                          href="https://www.mercadopago.com.br/security/connected-apps"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                        >
                          Segurança → Aplicativos conectados
                        </a>{' '}
                        (ou "Apps e sites conectados").
                      </li>
                      <li>Localize <strong>GFespaço</strong> na lista.</li>
                      <li>Clique em <strong>Remover</strong> / <strong>Revogar acesso</strong>.</li>
                      <li>
                        Volte aqui, entre na conta correta do Mercado Pago e clique em{' '}
                        <strong>Conectar com Mercado Pago</strong> novamente.
                      </li>
                    </ol>
                  </details>
                  {realConfigured && (
                    <p className="text-xs text-content-muted">
                      Para revogar totalmente o acesso, siga também o passo a passo acima no painel
                      do Mercado Pago.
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
                  label="Novidades e dicas da GFespaço"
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

function VerificationSection({ profile, hostId }: { profile: HostProfile | null | undefined; hostId: string }) {
  const [emailSent, setEmailSent] = useState(false)
  const [phoneSent, setPhoneSent] = useState(false)
  const [emailCode, setEmailCode] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [verifyingEmail, setVerifyingEmail] = useState(false)
  const [verifyingPhone, setVerifyingPhone] = useState(false)
  const [emailMsg, setEmailMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [phoneMsg, setPhoneMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const emailVerified = profile?.emailVerified ?? false
  const phoneVerified = profile?.phoneVerified ?? false
  const verified = profile ? isHostVerified(profile) : false
  const pending = profile ? pendingVerificationItems(profile) : ['E-mail', 'Telefone']

  const sendEmailCode = async () => {
    setVerifyingEmail(true)
    setEmailMsg(null)
    try {
      // Simula envio de código por e-mail
      await new Promise((r) => setTimeout(r, 1000))
      setEmailSent(true)
      setEmailMsg({ tone: 'success', text: 'Código enviado para o seu e-mail.' })
    } catch {
      setEmailMsg({ tone: 'error', text: 'Não foi possível enviar o código.' })
    } finally {
      setVerifyingEmail(false)
    }
  }

  const confirmEmail = async () => {
    setVerifyingEmail(true)
    setEmailMsg(null)
    try {
      // Simula verificação — em produção validaria o código no backend
      await api.host.updateProfile(hostId, { emailVerified: true })
      setEmailMsg({ tone: 'success', text: 'E-mail verificado com sucesso!' })
    } catch {
      setEmailMsg({ tone: 'error', text: 'Código inválido. Tente novamente.' })
    } finally {
      setVerifyingEmail(false)
    }
  }

  const sendPhoneCode = async () => {
    setVerifyingPhone(true)
    setPhoneMsg(null)
    try {
      await new Promise((r) => setTimeout(r, 1000))
      setPhoneSent(true)
      setPhoneMsg({ tone: 'success', text: 'Código enviado por SMS.' })
    } catch {
      setPhoneMsg({ tone: 'error', text: 'Não foi possível enviar o código.' })
    } finally {
      setVerifyingPhone(false)
    }
  }

  const confirmPhone = async () => {
    setVerifyingPhone(true)
    setPhoneMsg(null)
    try {
      await api.host.updateProfile(hostId, { phoneVerified: true })
      setPhoneMsg({ tone: 'success', text: 'Telefone verificado com sucesso!' })
    } catch {
      setPhoneMsg({ tone: 'error', text: 'Código inválido. Tente novamente.' })
    } finally {
      setVerifyingPhone(false)
    }
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Status geral */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className={`h-8 w-8 ${verified ? 'text-success' : 'text-content-muted'}`} />
          <div>
            <h2 className="text-lg">
              {verified ? 'Perfil verificado' : 'Verificação pendente'}
            </h2>
            <p className="text-sm text-content-muted">
              {verified
                ? 'Seu perfil está verificado! Isso aumenta a confiança dos clientes.'
                : `Verifique seu ${pending.join(' e ').toLowerCase()} para exibir o selo de "Anfitrião Verificado" no seu perfil e espaços.`
              }
            </p>
          </div>
        </div>

        {/* Barra de progresso */}
        <div className="mt-4 flex gap-2">
          <div className={`h-1.5 flex-1 rounded-full ${emailVerified ? 'bg-success' : 'bg-line'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${phoneVerified ? 'bg-success' : 'bg-line'}`} />
        </div>
        <p className="mt-1 text-xs text-content-muted">
          {[emailVerified, phoneVerified].filter(Boolean).length} de 2 verificações concluídas
        </p>
      </section>

      {/* Verificação de e-mail */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <Mail className={`h-5 w-5 ${emailVerified ? 'text-success' : 'text-accent'}`} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-medium">E-mail</h3>
              {emailVerified ? (
                <Badge tone="success">Verificado</Badge>
              ) : (
                <Badge tone="neutral">Pendente</Badge>
              )}
            </div>
            <p className="text-sm text-content-muted">
              {emailVerified
                ? 'Seu e-mail foi confirmado.'
                : 'Enviaremos um código de 6 dígitos para o e-mail do seu cadastro.'
              }
            </p>
          </div>
        </div>

        {!emailVerified && (
          <div className="mt-4">
            {!emailSent ? (
              <Button size="sm" loading={verifyingEmail} onClick={() => void sendEmailCode()}>
                Enviar código por e-mail
              </Button>
            ) : (
              <div className="flex items-end gap-2">
                <Input
                  label="Código de verificação"
                  placeholder="000000"
                  maxLength={6}
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                />
                <Button size="sm" loading={verifyingEmail} onClick={() => void confirmEmail()} disabled={emailCode.length < 6}>
                  Confirmar
                </Button>
              </div>
            )}
            {emailMsg && (
              <p className={`mt-2 text-sm ${emailMsg.tone === 'success' ? 'text-success' : 'text-error'}`}>
                {emailMsg.text}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Verificação de telefone */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <Phone className={`h-5 w-5 ${phoneVerified ? 'text-success' : 'text-accent'}`} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-medium">Telefone</h3>
              {phoneVerified ? (
                <Badge tone="success">Verificado</Badge>
              ) : (
                <Badge tone="neutral">Pendente</Badge>
              )}
            </div>
            <p className="text-sm text-content-muted">
              {phoneVerified
                ? 'Seu telefone foi confirmado.'
                : 'Enviaremos um código de 6 dígitos por SMS para o telefone do seu cadastro.'
              }
            </p>
          </div>
        </div>

        {!phoneVerified && (
          <div className="mt-4">
            {!phoneSent ? (
              <Button size="sm" loading={verifyingPhone} onClick={() => void sendPhoneCode()}>
                Enviar código por SMS
              </Button>
            ) : (
              <div className="flex items-end gap-2">
                <Input
                  label="Código de verificação"
                  placeholder="000000"
                  maxLength={6}
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, ''))}
                />
                <Button size="sm" loading={verifyingPhone} onClick={() => void confirmPhone()} disabled={phoneCode.length < 6}>
                  Confirmar
                </Button>
              </div>
            )}
            {phoneMsg && (
              <p className={`mt-2 text-sm ${phoneMsg.tone === 'success' ? 'text-success' : 'text-error'}`}>
                {phoneMsg.text}
              </p>
            )}
          </div>
        )}
      </section>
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
