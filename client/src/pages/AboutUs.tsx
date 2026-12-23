import { useState } from 'react'
import { ArrowRight, Check, FileText, HeartHandshake, Search as SearchIcon, ShieldCheck, X } from 'lucide-react'
import { LinkButton, Tabs } from '@/components/ui'
import { EVENT_TYPE_IMAGES } from '@/utils/constants'
import { useAuth } from '@/hooks/useAuth'

const pillars = [
  {
    icon: ShieldCheck,
    title: 'Pagamento protegido',
    text: 'O valor é processado pela plataforma e só é repassado ao anfitrião conforme as regras da reserva.',
  },
  {
    icon: FileText,
    title: 'Contrato em cada reserva',
    text: 'Gerado e assinado online automaticamente, com os dados da reserva. Sem papelada.',
  },
  {
    icon: SearchIcon,
    title: 'Preço claro desde o início',
    text: 'Locação, limpeza e adicionais somados antes de você pagar. O total que você vê é o total que paga.',
  },
  {
    icon: HeartHandshake,
    title: 'Gente de verdade',
    text: 'Cliente e anfitrião conversam pelo chat, e nosso time acompanha da primeira dúvida ao pós-evento.',
  },
]

const before = [
  'Ligar para vários lugares para saber preço e data',
  'Contrato em papel, assinado às pressas',
  'Pagar sinal sem nenhuma garantia',
  'Descobrir taxas extras só no fim',
]
const after = [
  'Comparar espaços, fotos e avaliações em minutos',
  'Contrato digital gerado na hora da reserva',
  'Pagamento protegido pela plataforma',
  'Preço total visível antes de reservar',
]

const journeys = {
  cliente: [
    { title: 'Busque e compare', text: 'Filtre por cidade, data, convidados e tipo de evento. Veja fotos, regras e avaliações.' },
    { title: 'Reserve online', text: 'Escolha a data e o período, confira o preço total e pague com segurança.' },
    { title: 'Aproveite o evento', text: 'Receba o contrato por e-mail e combine os detalhes com o anfitrião pelo chat.' },
  ],
  anfitriao: [
    { title: 'Anuncie de graça', text: 'Cadastre fotos, regras, períodos e preços em poucos minutos, sem custo.' },
    { title: 'Controle sua agenda', text: 'Bloqueie datas, registre aluguéis feitos por fora e acompanhe tudo no calendário.' },
    { title: 'Receba com segurança', text: 'Pagamento e contrato ficam por nossa conta; você foca em receber bem.' },
  ],
}

export default function AboutUs() {
  const [journey, setJourney] = useState<keyof typeof journeys>('cliente')
  const { listSpacePath } = useAuth()

  return (
    <>
      {/* Hero */}
      <section className="container-page grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
        <div>
          <p className="text-sm font-semibold text-accent">Quem somos</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">A gente cuida do espaço. Você cuida da festa.</h1>
          <p className="mt-5 max-w-xl text-md text-content-muted">
            A GFespaço conecta quem procura um lugar para o seu evento a quem tem um espaço para alugar.
            Busca, reserva, contrato e pagamento acontecem em um só lugar, de forma simples e segura para
            os dois lados.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/buscar" size="lg">
              Encontrar um espaço <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
            <LinkButton to={listSpacePath} size="lg" variant="secondary">
              Anunciar meu espaço
            </LinkButton>
          </div>
        </div>
        <div className="grid h-[360px] grid-cols-2 gap-3 sm:h-[440px]" aria-hidden>
          <img src={EVENT_TYPE_IMAGES.PARTY} alt="" className="h-full w-full rounded-modal object-cover" />
          <div className="grid gap-3">
            <img src={EVENT_TYPE_IMAGES.CORPORATE} alt="" className="h-full w-full rounded-modal object-cover" />
            <img src={EVENT_TYPE_IMAGES.BIRTHDAY} alt="" className="h-full w-full rounded-modal object-cover" />
          </div>
        </div>
      </section>

      {/* Antes x depois */}
      <section className="bg-surface-alt py-14 sm:py-20" aria-labelledby="sobre-por-que">
        <div className="container-page">
          <h2 id="sobre-por-que" className="max-w-2xl text-2xl font-semibold sm:text-3xl">
            Por que criamos a GFespaço
          </h2>
          <p className="mt-3 max-w-2xl text-content-muted">
            Alugar um espaço para evento ainda dava trabalho demais. Juntamos tudo numa experiência
            online, transparente para quem reserva e segura para quem anuncia.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-card bg-white/60 p-6 sm:p-8">
              <p className="text-sm font-semibold text-content-muted">Do jeito antigo</p>
              <ul className="mt-4 space-y-3">
                {before.map((t) => (
                  <li key={t} className="flex gap-3 text-content-muted">
                    <X className="mt-0.5 h-5 w-5 flex-shrink-0 text-error" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-card border border-line bg-white p-6 sm:p-8">
              <p className="text-sm font-semibold text-accent">Com a GFespaço</p>
              <ul className="mt-4 space-y-3">
                {after.map((t) => (
                  <li key={t} className="flex gap-3 font-medium">
                    <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Pilares */}
      <section className="container-page py-14 sm:py-20" aria-labelledby="sobre-compromissos">
        <h2 id="sobre-compromissos" className="text-2xl font-semibold sm:text-3xl">
          Nossos compromissos
        </h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <li key={p.title} className="flex flex-col gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
                <p.icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="text-lg font-semibold">{p.title}</h3>
              <p className="text-content-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Como funciona por perfil */}
      <section className="container-page pb-14 sm:pb-20" aria-labelledby="sobre-como">
        <div className="rounded-modal border border-line bg-white p-6 sm:p-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="sobre-como" className="text-2xl font-semibold sm:text-3xl">
              Como funciona
            </h2>
            <Tabs
              label="Perfil"
              tabs={[
                { value: 'cliente', label: 'Quero alugar' },
                { value: 'anfitriao', label: 'Tenho um espaço' },
              ]}
              active={journey}
              onChange={(v) => setJourney(v as keyof typeof journeys)}
            />
          </div>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {journeys[journey].map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2">
                <span className="font-display text-3xl font-bold text-accent">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="text-content-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 border-t border-line pt-6">
            {journey === 'cliente' ? (
              <LinkButton to="/buscar">
                Começar a busca <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            ) : (
              <LinkButton to={listSpacePath}>
                Anunciar meu espaço <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            )}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="container-page pb-16 sm:pb-24">
        <div data-navbar-dark className="rounded-modal bg-primary px-6 py-12 text-center text-white sm:px-14 sm:py-16">
          <h2 className="text-2xl font-semibold text-white sm:text-3xl">Pronto para o seu próximo evento?</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/80">
            Encontre o espaço certo ou comece a receber reservas hoje mesmo.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <LinkButton to="/buscar" size="lg">
              Buscar espaços <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
            <LinkButton to={listSpacePath} size="lg" variant="soft" className="bg-white text-content hover:bg-surface-alt">
              Quero anunciar
            </LinkButton>
          </div>
        </div>
      </section>
    </>
  )
}
