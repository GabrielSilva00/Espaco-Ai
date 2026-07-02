import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, ChevronDown, PartyPopper, Search as SearchIcon } from 'lucide-react'
import { SearchBar } from '@/components/shared/SearchBar'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { SpaceCardSkeleton, Button } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { EVENT_TYPE_IMAGES, EVENT_TYPE_LABELS, HOME_CATEGORIES } from '@/utils/constants'

export default function Home() {
  const { data: featured, loading } = useAsync(() => api.spaces.featured(), [])

  return (
    <>
      {/* HERO com vídeo em background */}
      <section className="relative flex min-h-[88vh] items-center overflow-hidden">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src="/videos/hero-espacoai.mp4"
          autoPlay
          muted
          loop
          playsInline
          poster=""
          aria-hidden
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/85 via-primary/40 to-primary/30" />
        {/* Logotipo — só mobile, topo centralizado, revelado da direita para a esquerda */}
        <img
          src="/logo.png"
          alt="EspaçoAI"
          className="absolute left-1/2 top-8 z-10 h-14 w-auto -translate-x-1/2 animate-logo-reveal [filter:brightness(0)_invert(1)] md:hidden"
        />
        <div className="container-page relative z-10 py-20">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold leading-[1.05] text-white sm:text-[3.5rem]">
              O espaço ideal para o seu evento
            </h1>
            <p className="mt-3 max-w-lg text-base text-white/85 sm:mt-4 sm:text-lg">
              Encontre e reserve espaços para eventos, shows e produções em todo o Brasil.
            </p>
          </div>
          {/* Busca — oculta no mobile (a aba "Buscar" cobre esse fluxo) */}
          <div className="mt-8 hidden max-w-3xl md:block">
            <SearchBar variant="hero" />
          </div>
        </div>

        {/* Indicador de "há mais conteúdo abaixo" (mobile) */}
        <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center md:hidden">
          <ChevronDown className="h-7 w-7 animate-bounce text-white/80" aria-hidden />
        </div>
      </section>

      {/* CATEGORIAS */}
      <section className="container-page py-14">
        <h2 className="text-2xl">Para cada tipo de evento</h2>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 no-scrollbar md:grid md:grid-cols-7 md:gap-4 md:overflow-visible">
          {HOME_CATEGORIES.map((type) => (
            <Link
              key={type}
              to={`/buscar?tipo=${type}`}
              className="group relative w-28 flex-shrink-0 overflow-hidden rounded-card md:w-auto"
            >
              {/* foto */}
              <div className="aspect-[2/3] md:aspect-[3/4]">
                <img
                  src={EVENT_TYPE_IMAGES[type]}
                  alt={EVENT_TYPE_LABELS[type]}
                  className="h-full w-full object-cover transition-transform duration-500 ease-soft group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              {/* gradiente + label */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-2 pb-2 pt-8 md:px-3 md:pb-3 md:pt-10">
                <span className="text-xs font-semibold leading-tight text-white drop-shadow md:text-sm">
                  {EVENT_TYPE_LABELS[type]}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* DESTAQUES — layout magazine assimétrico */}
      <section className="container-page pb-16">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="micro-label">Selecionados a dedo</p>
            <h2 className="text-2xl">Espaços em destaque</h2>
          </div>
          <Link to="/buscar" className="hidden items-center gap-1 text-sm font-medium text-primary hover:text-accent sm:flex">
            Ver todos os espaços <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading || !featured ? (
          <div className="grid gap-5 md:grid-cols-3">
            <SpaceCardSkeleton />
            <SpaceCardSkeleton />
            <SpaceCardSkeleton />
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {featured[0] && <SpaceCard space={featured[0]} featured className="lg:row-span-2" />}
            {featured.slice(1).map((s) => (
              <SpaceCard key={s.id} space={s} />
            ))}
          </div>
        )}

        <Link to="/buscar" className="mt-6 flex items-center gap-1 text-sm font-medium text-primary sm:hidden">
          Ver todos os espaços <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="bg-surface-alt py-16">
        <div className="container-page">
          <h2 className="text-center text-2xl">Como funciona</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              { icon: SearchIcon, title: 'Busque o espaço ideal', text: 'Filtre por tipo de evento, data, número de convidados e infraestrutura.' },
              { icon: CalendarCheck, title: 'Reserve com contrato digital', text: 'Pague online com segurança e assine o contrato gerado automaticamente.' },
              { icon: PartyPopper, title: 'Realize seu evento', text: 'Do show à confraternização: cuidamos da burocracia para você focar no que importa.' },
            ].map((step, i) => (
              <div key={step.title} className="flex flex-col items-start">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
                  <step.icon className="h-5 w-5" />
                </span>
                <p className="mt-4 font-display text-sm text-accent">Passo {i + 1}</p>
                <h3 className="mt-1 text-xl">{step.title}</h3>
                <p className="mt-2 text-content-muted">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA ANFITRIÃO */}
      <section className="container-page py-16">
        <div className="overflow-hidden rounded-modal bg-primary px-8 py-12 text-white md:px-14 md:py-16">
          <div className="max-w-xl">
            <h2 className="text-2xl text-white sm:text-3xl">Tem um espaço? Transforme-o em renda.</h2>
            <p className="mt-3 text-white/80">
              Anuncie gratuitamente, defina sua disponibilidade e receba reservas com contrato e
              pagamento garantidos pela plataforma.
            </p>
            <Link to="/seja-anfitriao" className="mt-6 inline-block">
              <Button variant="accent" size="lg">
                Comece agora <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
