import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, CalendarCheck, Check, FileSignature, Gift, Search as SearchIcon, ShieldCheck, Wallet } from 'lucide-react'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { SearchBar } from '@/components/shared/SearchBar'
import { AnimatedLogo } from '@/components/brand/AnimatedLogo'
import { ARCH_PATH } from '@/components/brand/BrandMark'
import { BackgroundVideo } from '@/components/brand/BackgroundVideo'
import { ErrorState, LinkButton, SpaceCardSkeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services'
import { EVENT_TYPE_IMAGES, EVENT_TYPE_LABELS, HOME_CATEGORIES } from '@/utils/constants'

const STEPS = [
  {
    icon: SearchIcon,
    title: 'Encontre o espaço',
    text: 'Filtre por cidade, data, número de convidados e tipo de evento. O preço total aparece antes de reservar.',
  },
  {
    icon: FileSignature,
    title: 'Reserve com contrato',
    text: 'Pague online com segurança e assine o contrato digital, gerado automaticamente.',
  },
  {
    icon: CalendarCheck,
    title: 'Aproveite o evento',
    text: 'Combine detalhes pelo chat com o anfitrião e acompanhe tudo em "Minhas reservas".',
  },
]

const TRUST = [
  { icon: Wallet, title: 'Preço sem surpresa', text: 'Taxas, limpeza e adicionais somados antes do pagamento.' },
  { icon: ShieldCheck, title: 'Pagamento protegido', text: 'O valor fica com a plataforma até a reserva ser confirmada.' },
  { icon: FileSignature, title: 'Contrato digital', text: 'Assinado online a cada reserva, sem papelada.' },
]

export default function Home() {
  const { data: featured, loading, error, reload } = useAsync(() => api.spaces.featured(), [])

  return (
    <>
      {/* HERO — vídeo de fundo, abertura da marca e a busca logo abaixo */}
      <section data-navbar-dark data-navbar-hero className="relative isolate bg-primary">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <BackgroundVideo src="/videos/hero-eventos-grade.mp4" introDurationMs={900} randomizeGrid />
          {/* Véu para legibilidade: mais escuro embaixo, onde ficam o texto e a busca */}
          <div className="absolute inset-0 bg-primary/80" />
          {/* Topo mais escuro para o menu transparente ficar legível */}
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-primary/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-primary/90 to-transparent" />
        </div>

        {/* Cobre a tela inteira (100svh) — o vídeo começa atrás do menu transparente */}
        <div className="container-page flex min-h-[100svh] flex-col items-center justify-center gap-8 pb-36 pt-24 text-center md:pb-20 md:pt-28 md:[@media(min-height:720px)]:pt-40">
          {/* Título da página para leitores de tela/SEO; visualmente a marca é o destaque */}
          <h1 className="sr-only">GFespaço: espaços para eventos</h1>
          <div data-hero-logo className="pointer-events-none relative z-10">
            <AnimatedLogo />
          </div>
          {/* Busca um pouco abaixo da marca, com a frase de apoio logo embaixo dela */}
          <div className="flex w-full flex-col items-center gap-5 md:mt-8 md:[@media(min-height:720px)]:mt-28">
            <SearchBar className="w-full max-w-[21rem] text-left shadow-modal sm:max-w-xl" />
            <p className="hidden max-w-xl text-md text-white/90 md:block lg:max-w-none lg:whitespace-nowrap">
              Compare espaços, veja o preço total antes de reservar e assine o contrato online.
            </p>
          </div>
        </div>

        {/* Indicador para rolar a página (acima da tab bar no celular) */}
        <button
          type="button"
          onClick={() => document.getElementById('home-categorias')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="group absolute inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] mx-auto flex w-fit flex-col items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white/80 transition-colors duration-fast hover:text-white md:bottom-6"
        >
          <span>Role para ver mais</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40 motion-safe:animate-scroll-hint">
            <ChevronDown className="h-5 w-5" aria-hidden />
          </span>
        </button>
      </section>

      {/* CATEGORIAS */}
      <section className="container-page scroll-mt-20 pb-14 pt-12 sm:pt-16" aria-labelledby="home-categorias">
        <h2 id="home-categorias" className="text-xl font-semibold sm:text-2xl">
          Qual é o seu evento?
        </h2>
        <ul className="no-scrollbar -mx-5 mt-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
          {HOME_CATEGORIES.map((type) => (
            <li key={type} className="w-32 flex-shrink-0 snap-start sm:w-auto">
              <Link to={`/buscar?tipo=${type}`} className="group flex flex-col gap-2">
                <span className="block aspect-[3/4] overflow-hidden rounded-card bg-surface-alt">
                  <img
                    src={EVENT_TYPE_IMAGES[type]}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-slow ease-soft [@media(hover:hover)]:group-hover:scale-105"
                  />
                </span>
                <span className="text-sm font-semibold text-content group-hover:text-accent">{EVENT_TYPE_LABELS[type]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* DESTAQUES */}
      <section className="container-page pb-16 sm:pb-20" aria-labelledby="home-destaques">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 id="home-destaques" className="text-xl font-semibold sm:text-2xl">
            Espaços em destaque
          </h2>
          <Link
            to="/buscar"
            className="inline-flex items-center gap-1 text-sm font-semibold text-accent underline-offset-4 hover:underline"
          >
            Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {error ? (
          <ErrorState onRetry={reload} className="rounded-card border border-line bg-white" />
        ) : loading || !featured ? (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <SpaceCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {featured.slice(0, 6).map((s) => (
              <SpaceCard key={s.id} space={s} />
            ))}
          </div>
        )}
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="container-page scroll-mt-20 pb-16 sm:pb-20" aria-labelledby="home-como">
        <div className="rounded-modal bg-surface-alt px-6 py-10 sm:px-10 sm:py-14">
          <h2 id="home-como" className="text-2xl font-semibold sm:text-3xl">
            Como funciona
          </h2>
          <p className="mt-2 max-w-xl text-content-muted">Do primeiro clique ao dia do evento, em três passos.</p>
          <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex flex-col gap-3">
                <span className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-accent">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-content-muted">Passo {i + 1}</span>
                </span>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-content-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-10 grid gap-4 border-t border-line pt-8 sm:grid-cols-3">
            {TRUST.map((t) => (
              <li key={t.title} className="flex gap-3">
                <t.icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-success" aria-hidden />
                <div>
                  <p className="font-semibold">{t.title}</p>
                  <p className="text-sm text-content-muted">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA ANFITRIÃO */}
      <HostCta />
    </>
  )
}

const HOST_BENEFITS = [
  { icon: Wallet, title: 'Pagamento garantido', text: 'O cliente paga ao reservar, pelo Mercado Pago.' },
  { icon: FileSignature, title: 'Contrato automático', text: 'Gerado e assinado digitalmente a cada reserva.' },
  { icon: CalendarCheck, title: 'Agenda sob controle', text: 'Você define datas, períodos, preços e regras.' },
]

const FLOW_STEPS = ['Reserva solicitada', 'Contrato assinado', 'Pagamento aprovado']

/** Convite para anunciar: benefícios, oferta de boas-vindas e o fluxo da reserva. */
function HostCta() {
  const { isHost, listSpacePath } = useAuth()
  const { data: settings } = useAsync(() => api.settings.getPlatformSettings(), [])
  const freeBookings = settings?.welcomeFreeBookings ?? 0

  return (
    <section className="container-page pb-16 sm:pb-24" aria-labelledby="home-anfitriao">
      <div data-navbar-dark className="relative isolate grid overflow-hidden rounded-modal bg-primary text-white lg:grid-cols-[1.1fr_1fr]">
        {/* Arco da marca ao fundo, bem discreto */}
        <svg
          viewBox="10 12 48 48"
          className="pointer-events-none absolute -bottom-40 -left-28 -z-10 h-[420px] w-[420px] text-white/[0.04]"
          aria-hidden
        >
          <path d={ARCH_PATH} stroke="currentColor" strokeWidth={6} strokeLinecap="round" fill="none" />
        </svg>

        <div className="px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
          <p className="inline-flex items-center gap-2 rounded-badge bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-white/85">
            Para anfitriões
          </p>
          <h2 id="home-anfitriao" className="mt-4 max-w-xl text-2xl font-bold leading-tight text-white sm:text-3xl">
            Transforme as datas livres do seu espaço em renda.
          </h2>
          <p className="mt-4 max-w-lg text-md text-white/80">
            Anuncie grátis e receba reservas de eventos com tudo resolvido pela plataforma.
          </p>

          <ul className="mt-8 grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
            {HOST_BENEFITS.map((b) => (
              <li key={b.title} className="flex gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-light">
                  <b.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-semibold text-white">{b.title}</p>
                  <p className="mt-0.5 text-sm text-white/70">{b.text}</p>
                </div>
              </li>
            ))}
          </ul>

          {freeBookings > 0 && !isHost && (
            <p className="mt-8 flex items-start gap-3 border-l-2 border-accent-light pl-4 text-white/90">
              <Gift className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-light" aria-hidden />
              <span>
                <strong className="text-white">
                  {freeBookings === 1 ? 'Sua primeira reserva sai sem taxa.' : `Suas ${freeBookings} primeiras reservas saem sem taxa.`}
                </strong>{' '}
                Oferta de boas-vindas para novos anfitriões.
              </span>
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <LinkButton to={listSpacePath} size="lg">
              {isHost ? 'Ir para o painel' : 'Anunciar meu espaço'} <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
            <LinkButton to="/ajuda" size="lg" variant="ghost" className="text-white hover:bg-white/10">
              Tirar dúvidas
            </LinkButton>
          </div>
        </div>

        {/* Imagem ocupando a lateral, com o fluxo da reserva por cima */}
        <div className="relative min-h-[220px] sm:min-h-[300px] lg:min-h-full">
          <img
            src={EVENT_TYPE_IMAGES.WEDDING}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-primary lg:via-primary/10" />
          <div className="absolute bottom-6 right-8 hidden w-72 rounded-card bg-white p-4 text-content shadow-modal sm:block">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-content-muted">Como funciona</p>
            <ol className="mt-3 space-y-2.5">
              {FLOW_STEPS.map((step) => (
                <li key={step} className="flex items-center gap-2.5 text-sm font-semibold">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success-soft text-success">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
