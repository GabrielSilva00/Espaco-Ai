import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ChevronDown, Check, TrendingUp, ShieldCheck, CalendarClock, Gift } from 'lucide-react'
import { Button, Input, Select, LinkButton } from '@/components/ui'
import { Img } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { isValidDocument, maskCNPJ, maskCPF, maskPhone } from '@/utils/format'
import { cn } from '@/utils/cn'

export default function HostOnboarding() {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <OnboardingWizard /> : <Landing />
}

/* -------------------------------------------------------------------------- */
/* Landing (visitante)                                                         */
/* -------------------------------------------------------------------------- */

const benefits = [
  { icon: TrendingUp, title: 'Renda extra', text: 'Monetize seu espaço nos dias e períodos que quiser.' },
  { icon: ShieldCheck, title: 'Pagamento garantido', text: 'A GFespaço processa o pagamento e gera o contrato.' },
  { icon: CalendarClock, title: 'Você no controle', text: 'Defina disponibilidade, preços e regras da casa.' },
]

const faqs = [
  { q: 'Quanto custa para anunciar?', a: 'Anunciar é gratuito. A GFespaço cobra uma taxa de serviço apenas quando você recebe uma reserva, e as primeiras reservas de cada anfitrião saem sem taxa.' },
  { q: 'Como recebo os pagamentos?', a: 'Os valores são depositados na sua conta bancária após o evento, descontada a comissão da plataforma.' },
  { q: 'Posso bloquear datas?', a: 'Sim. Pelo calendário do painel você bloqueia datas e gerencia a disponibilidade do seu espaço.' },
  { q: 'E se houver danos ao espaço?', a: 'Cada reserva inclui uma caução pré-autorizada, liberada após o evento descontados eventuais danos.' },
]

function Landing() {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  // Oferta de boas-vindas vem das configurações (o admin pode mudar ou desligar)
  const { data: offer } = useAsync(() => api.settings.getPlatformSettings(), [])
  return (
    <>
      <section data-navbar-dark className="relative overflow-hidden bg-primary text-white">
        <Img
          src="https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1600&q=80"
          alt=""
          fallbackSeed="host-hero"
          className="absolute inset-0 h-full w-full opacity-30"
        />
        <div className="container-page relative py-20 lg:py-28">
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl font-semibold leading-tight text-white sm:text-4xl">
              Tem um espaço? Transforme-o em renda.
            </h1>
            <p className="mt-4 text-lg text-white/85">
              Anuncie gratuitamente e receba reservas de eventos com contrato e pagamento garantidos
              pela GFespaço.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to="/cadastrar" variant="accent" size="lg">Comece agora</LinkButton>
              <LinkButton to="/entrar" variant="secondary" size="lg" className="border-white text-white hover:bg-white hover:text-primary">
                  Já tenho conta
                </LinkButton>
            </div>
            {offer && offer.welcomeFreeBookings > 0 && (
              <p className="mt-10 inline-flex items-start gap-3 rounded-card bg-white/10 px-4 py-3 text-white">
                <Gift className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-light" aria-hidden />
                <span>
                  <strong>
                    {offer.welcomeFreeBookings === 1
                      ? 'Sua primeira reserva sem taxa de serviço.'
                      : `Suas ${offer.welcomeFreeBookings} primeiras reservas sem taxa de serviço.`}
                  </strong>{' '}
                  <span className="text-white/80">
                    {offer.welcomeMonths > 0
                      ? `Válido por ${offer.welcomeMonths} meses a partir do seu primeiro anúncio.`
                      : 'Sem prazo: elas valem quando as reservas chegarem.'}
                  </span>
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {benefits.map((b) => (
            <div key={b.title} className="rounded-card border border-line bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-input bg-surface-alt text-accent">
                <b.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-xl">{b.title}</h3>
              <p className="mt-1 text-content-muted">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page py-16">
        <h2 className="text-center text-2xl">Perguntas frequentes</h2>
        <div className="mx-auto mt-8 max-w-2xl divide-y divide-line rounded-card border border-line bg-white">
          {faqs.map((f, i) => (
            <div key={f.q}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left font-medium"
              >
                {f.q}
                <ChevronDown className={cn('h-5 w-5 flex-shrink-0 transition-transform', openFaq === i && 'rotate-180')} />
              </button>
              {openFaq === i && <p className="px-4 pb-4 text-content-muted">{f.a}</p>}
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <LinkButton to="/cadastrar" size="lg">Anunciar meu espaço</LinkButton>
        </div>
      </section>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* Wizard (logado)                                                             */
/* -------------------------------------------------------------------------- */

function OnboardingWizard() {
  const navigate = useNavigate()
  const { user, isHost, updateProfile } = useAuth()
  // Anfitrião com cadastro de anfitrião completo não refaz o assistente
  const { data: hostProfile, loading: loadingProfile } = useAsync(
    () => (user ? api.host.profile(user.id) : Promise.resolve(null)),
    [user?.id],
  )
  const [form, setForm] = useState<{ personType: 'PF' | 'PJ'; cpfCnpj: string; phone: string }>({
    personType: 'PF',
    cpfCnpj: '',
    phone: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setError(null)
    if (!isValidDocument(form.cpfCnpj, form.personType)) {
      setError(form.personType === 'PJ' ? 'CNPJ inválido. Confira os números.' : 'CPF inválido. Confira os números.')
      return
    }
    setSaving(true)
    try {
      await api.host.updateProfile(user.id, {
        personType: form.personType,
        cpfCnpj: form.cpfCnpj,
        phone: form.phone,
        whatsapp: form.phone,
      })
      // Cliente que vira anfitrião passa a ser "ambos": sem isto o painel (rota só de
      // anfitrião) mandava de volta para esta página.
      if (user.role === 'CLIENT') await updateProfile({ role: 'BOTH' })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar seus dados. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  if (!done && isHost && hostProfile?.cpfCnpj) return <Navigate to="/anfitriao/painel" replace />
  if (!done && loadingProfile) return null

  // Tela de conclusão — cadastrar espaço é opcional.
  if (done) {
    return (
      <div className="container-page max-w-2xl py-10">
        <div className="rounded-card border border-line bg-white p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold">Cadastro concluído!</h1>
          <p className="mt-1 text-content-muted">
            Seus dados de anfitrião foram salvos. Deseja cadastrar seu espaço de evento agora?
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button onClick={() => navigate('/anfitriao/espacos/novo')}>Sim, cadastrar espaço</Button>
            <Button variant="secondary" onClick={() => navigate('/anfitriao/painel')}>
              Agora não, ir para o painel
            </Button>
          </div>
          <p className="mt-4 text-xs text-content-muted">
            Você pode cadastrar seus espaços quando quiser, pelo painel do anfitrião.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-2xl font-semibold sm:text-3xl">Torne-se um anfitrião</h1>
      <p className="text-content-muted">Confirme seus dados para começar a receber reservas.</p>

      <form onSubmit={submit} className="mt-6 rounded-card border border-line bg-white p-6">
        <div className="space-y-4">
          <Select
            label="Tipo de pessoa"
            options={[
              { value: 'PF', label: 'Pessoa Física' },
              { value: 'PJ', label: 'Pessoa Jurídica' },
            ]}
            value={form.personType}
            onChange={(e) => set('personType', e.target.value as 'PF' | 'PJ')}
          />
          <Input
            label={
              <>
                {form.personType === 'PJ' ? 'CNPJ' : 'CPF'}{' '}
                <span aria-hidden className="text-error">
                  *
                </span>
              </>
            }
            placeholder={form.personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
            inputMode="numeric"
            autoComplete="off"
            value={form.cpfCnpj}
            onChange={(e) =>
              set('cpfCnpj', form.personType === 'PJ' ? maskCNPJ(e.target.value) : maskCPF(e.target.value))
            }
            required
            aria-required="true"
          />
          <Input
            label="Telefone / WhatsApp"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="(11) 99999-9999"
            value={form.phone}
            onChange={(e) => set('phone', maskPhone(e.target.value))}
          />
          <p className="text-xs text-content-muted">
            Os pagamentos dos clientes são processados pelo Mercado Pago. Você conectará
            sua conta do Mercado Pago nas configurações do painel após o cadastro,
            sem precisar informar dados bancários aqui.
          </p>
        </div>

        {error && <p className="mt-4 text-sm text-error">{error}</p>}

        <div className="mt-5 flex justify-between">
          <Button type="button" variant="secondary" onClick={() => navigate('/')}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            <Check className="h-4 w-4" /> Concluir cadastro
          </Button>
        </div>
      </form>
    </div>
  )
}
