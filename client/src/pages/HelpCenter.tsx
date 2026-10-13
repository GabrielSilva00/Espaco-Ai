import { useMemo, useState } from 'react'
import { ChevronDown, Mail, MessageCircle, Phone, Search } from 'lucide-react'
import { Input, LinkButton, PageHeader, Tabs } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services'
import { cn } from '@/utils/cn'

type Topic = 'alugar' | 'anunciar' | 'pagamentos' | 'conta'

interface Faq {
  topic: Topic
  q: string
  /** Texto da resposta; `fee`/`welcome` são trocados pelos valores configurados. */
  a: string
}

const TOPICS: { value: Topic | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todas' },
  { value: 'alugar', label: 'Quero alugar' },
  { value: 'anunciar', label: 'Sou anfitrião' },
  { value: 'pagamentos', label: 'Pagamentos e cancelamento' },
  { value: 'conta', label: 'Minha conta' },
]

const FAQS: Faq[] = [
  // Quem aluga
  { topic: 'alugar', q: 'Como reservo um espaço?', a: 'Busque pela cidade, data e número de convidados, abra o espaço e escolha o período (manhã, tarde, noite ou dia inteiro). O preço total aparece antes de você confirmar. Depois é só aceitar o contrato e pagar.' },
  { topic: 'alugar', q: 'O preço que aparece é o preço final?', a: 'Sim. O valor mostrado já inclui o período, o acréscimo de fim de semana (quando houver), a taxa de limpeza e os serviços adicionais que você escolher. Não há taxa surpresa no pagamento.' },
  { topic: 'alugar', q: 'Quando minha reserva fica confirmada?', a: 'Assim que o pagamento é aprovado. Você recebe a confirmação por e-mail e a reserva aparece em "Minhas reservas", com o contrato assinado.' },
  { topic: 'alugar', q: 'Posso falar com o anfitrião antes de reservar?', a: 'Pode. Na página do espaço, toque em "Enviar mensagem". A conversa fica salva em "Mensagens".' },
  { topic: 'alugar', q: 'O contrato tem validade?', a: 'Tem. O contrato é gerado automaticamente com os dados da reserva e aceito por assinatura eletrônica, que tem validade jurídica. Você pode ver, imprimir ou baixar o PDF a qualquer momento.' },
  { topic: 'alugar', q: 'O que é a caução?', a: 'Alguns espaços pedem uma caução contra danos. O valor aparece no anúncio e no contrato, e é liberado em até alguns dias úteis após o evento, descontados eventuais danos.' },

  // Anfitrião
  { topic: 'anunciar', q: 'Quanto custa anunciar?', a: 'Anunciar é gratuito. A GFespaço cobra uma comissão de {fee} sobre cada reserva paga pela plataforma, descontada do repasse. {welcome}' },
  { topic: 'anunciar', q: 'Como recebo os pagamentos?', a: 'Conecte sua conta do Mercado Pago em Configurações → Recebimento. O valor de cada reserva cai direto na sua conta, já com a comissão descontada. O prazo de liberação segue as regras do Mercado Pago.' },
  { topic: 'anunciar', q: 'Como cadastro meu espaço?', a: 'No painel do anfitrião, vá em "Meus espaços" → "Cadastrar espaço". São 5 etapas: dados básicos, fotos, preços e horários de cada período, regras e serviços adicionais.' },
  { topic: 'anunciar', q: 'Como evito reserva em data ocupada?', a: 'No Calendário, bloqueie as datas indisponíveis ou registre os aluguéis que você fechou fora do site. Datas bloqueadas ou reservadas não aparecem para os clientes.' },
  { topic: 'anunciar', q: 'Tenho clientes fora do site. Posso cobrar pela plataforma?', a: 'Pode. Registre o aluguel manual no Calendário e gere um link de pagamento em "Link de pagamento". O contrato digital é criado junto e o aluguel é marcado como pago quando o cliente paga.' },
  { topic: 'anunciar', q: 'Posso personalizar o contrato?', a: 'Sim. Em Contratos → "Configurar modelo" você escolhe a política de cancelamento, a cláusula de danos e adiciona cláusulas próprias. Dados das partes, valores, horários e regras do espaço entram automaticamente.' },

  // Pagamentos e cancelamento
  { topic: 'pagamentos', q: 'Quais formas de pagamento são aceitas?', a: 'Pix e cartão de crédito em até 3 parcelas, processados com segurança pelo Mercado Pago. A GFespaço não guarda os dados do seu cartão.' },
  { topic: 'pagamentos', q: 'Como funciona o cancelamento?', a: 'Depende da política do espaço: Flexível (reembolso total até 7 dias antes), Moderada (até 15 dias) ou Rígida (até 30 dias). Depois desse prazo, e até 1 dia antes do evento, o reembolso é de 50%. Na véspera ou no dia, não há reembolso.' },
  { topic: 'pagamentos', q: 'E se o anfitrião cancelar?', a: 'Você recebe o reembolso integral e um e-mail com o motivo informado pelo anfitrião.' },
  { topic: 'pagamentos', q: 'Quanto tempo demora o reembolso?', a: 'O valor volta pelo mesmo meio de pagamento. No Pix costuma ser rápido; no cartão, o prazo depende do banco ou da operadora e pode aparecer em até duas faturas.' },

  // Conta
  { topic: 'conta', q: 'Por que preciso confirmar meu e-mail?', a: 'Para proteger sua conta e garantir que você receba confirmações e contratos. A confirmação é pedida antes da primeira reserva. Quem entra com o Google já tem o e-mail confirmado.' },
  { topic: 'conta', q: 'Criei a conta com e-mail e senha. Posso entrar com o Google?', a: 'Pode, se o e-mail do Google for o mesmo da conta. Você entra na mesma conta, com suas reservas e dados.' },
  { topic: 'conta', q: 'Esqueci minha senha. E agora?', a: 'Na tela de entrar, toque em "Esqueci a senha" e informe seu e-mail. Enviamos um link para criar uma nova senha.' },
  { topic: 'conta', q: 'Como viro anfitrião?', a: 'Acesse "Anunciar meu espaço", informe seu CPF ou CNPJ e cadastre o espaço. Você pode reservar e anunciar com a mesma conta.' },
  { topic: 'conta', q: 'Como excluo minha conta?', a: 'Em Perfil, no fim da página, use "Excluir minha conta". Seus dados são tratados conforme a LGPD.' },
]

const normalize = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const digits = (v: string) => v.replace(/\D/g, '')

/** Central de ajuda pública: dúvidas de quem aluga e de quem anuncia, com busca e contato. */
export default function HelpCenter() {
  const [topic, setTopic] = useState<Topic | 'todos'>('todos')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const { listSpacePath } = useAuth()
  const { data: settings } = useAsync(() => api.settings.getPlatformSettings(), [])
  const { data: contact } = useAsync(() => api.settings.getSiteContact(), [])

  const fill = (text: string) => {
    const fee = settings ? `${+(settings.serviceFeeRate * 100).toFixed(1)}%`.replace('.', ',') : 'uma porcentagem'
    const welcome =
      settings && settings.welcomeFreeBookings > 0
        ? `As suas ${settings.welcomeFreeBookings} primeiras reservas saem sem comissão${
            settings.welcomeMonths > 0 ? ` (válido por ${settings.welcomeMonths} meses a partir do primeiro anúncio)` : ', sem prazo para usar'
          }.`
        : ''
    return text.replace('{fee}', fee).replace('{welcome}', welcome).trim()
  }

  const visible = useMemo(() => {
    const q = normalize(query.trim())
    return FAQS.filter(
      (f) =>
        (topic === 'todos' || f.topic === topic) &&
        (!q || normalize(f.q).includes(q) || normalize(f.a).includes(q)),
    )
  }, [topic, query])

  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <PageHeader
        title="Central de ajuda"
        description="Respostas rápidas para quem quer alugar um espaço e para quem anuncia na GFespaço."
      />

      <div className="mt-6">
        <Input
          leftIcon={<Search className="h-4 w-4" />}
          placeholder="Busque por pagamento, cancelamento, contrato…"
          aria-label="Buscar na central de ajuda"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <Tabs
        className="mt-4"
        wrap
        label="Assuntos"
        tabs={TOPICS}
        active={topic}
        onChange={(v) => setTopic(v as Topic | 'todos')}
      />

      <div className="mt-6 divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
        {visible.length ? (
          visible.map((f) => {
            const isOpen = open === f.q
            return (
              <div key={f.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : f.q)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold transition-colors duration-fast hover:bg-surface-alt"
                >
                  {f.q}
                  <ChevronDown
                    className={cn('h-5 w-5 flex-shrink-0 text-content-muted transition-transform duration-base', isOpen && 'rotate-180')}
                    aria-hidden
                  />
                </button>
                {isOpen && <p className="px-5 pb-5 leading-relaxed text-content-muted">{fill(f.a)}</p>}
              </div>
            )
          })
        ) : (
          <p className="p-6 text-content-muted">
            Nada encontrado para “{query}”. Tente outra palavra ou fale com a gente abaixo.
          </p>
        )}
      </div>

      {/* Contato */}
      <section className="mt-10 rounded-card border border-line bg-surface-alt p-6" aria-labelledby="ajuda-contato">
        <h2 id="ajuda-contato" className="text-lg font-semibold">Não achou o que procurava?</h2>
        <p className="mt-1 text-content-muted">Fale com a nossa equipe. Respondemos em horário comercial.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {contact?.whatsapp && (
            <a
              href={`https://wa.me/55${digits(contact.whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white transition-colors duration-fast hover:bg-accent-hover"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
            </a>
          )}
          {contact?.email && (
            <a
              href={`mailto:${contact.email}`}
              className="pressable inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-5 text-sm font-semibold transition-colors duration-fast hover:bg-surface"
            >
              <Mail className="h-4 w-4" aria-hidden /> {contact.email}
            </a>
          )}
          {contact?.phone && (
            <a
              href={`tel:${digits(contact.phone)}`}
              className="pressable inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-white px-5 text-sm font-semibold transition-colors duration-fast hover:bg-surface"
            >
              <Phone className="h-4 w-4" aria-hidden /> {contact.phone}
            </a>
          )}
        </div>
        <p className="mt-6 text-sm text-content-muted">
          Quer anunciar?{' '}
          <LinkButton to={listSpacePath} variant="ghost" size="sm" className="-ml-2 align-baseline">
            Anunciar meu espaço
          </LinkButton>
        </p>
      </section>
    </div>
  )
}
