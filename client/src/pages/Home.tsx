import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, ChevronDown, FileText, PartyPopper, Search as SearchIcon, ShieldCheck, Store } from 'lucide-react'
import { SearchBar } from '@/components/shared/SearchBar'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { SpaceCardSkeleton, Button } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { EVENT_TYPE_IMAGES, EVENT_TYPE_LABELS, HOME_CATEGORIES } from '@/utils/constants'

export default function Home() {
  const { data: featured, loading } = useAsync(() => api.spaces.featured(), [])
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoFailed, setVideoFailed] = useState(false)

  // Autoplay é bloqueado por alguns navegadores (e pausado ao voltar de outra aba).
  // Tentamos dar play() ativamente no carregamento e quando a aba volta a ficar visível.
  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    const tryPlay = () => {
      el.play().catch(() => {
        /* silencioso: se o autoplay for bloqueado, o gradiente/fallback cobre a área */
      })
    }
    tryPlay()
    const onVisible = () => document.visibilityState === 'visible' && tryPlay()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  return (
    <>
      {/* HERO com vídeo em background */}
      <section className="relative flex min-h-[88vh] items-center overflow-hidden bg-primary">
        {!videoFailed && (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover"
            src="/videos/hero-gfespaco.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onError={() => setVideoFailed(true)}
            aria-hidden
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/55 to-primary/45" />
        {/* Logotipo — só mobile, topo centralizado, revelado da esquerda para a direita */}
        <img
          src="/logo.png"
          alt="GFespaço"
          className="absolute left-1/2 top-8 z-10 h-14 w-auto -translate-x-1/2 animate-logo-reveal md:hidden"
        />
        <div className="container-page relative z-10 py-20">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold leading-[1.05] text-white sm:text-[3.5rem]">
              O espaço ideal para o seu evento
            </h1>
            <p className="mt-3 max-w-lg text-base text-white sm:mt-4 sm:text-lg">
              Encontre e reserve espaços para eventos, shows e produções em todo o Brasil.
            </p>
          </div>
          <div className="mt-8 max-w-3xl">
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
                <span className="block min-w-0 break-words text-xs font-semibold leading-tight text-white drop-shadow md:text-sm">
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
      <section id="como-funciona" className="bg-surface-alt py-16 sm:py-20">
        <div className="container-page">
          <p className="micro-label text-center">Simples e rápido</p>
          <h2 className="mt-1 text-center text-2xl sm:text-3xl">Como funciona</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-content-muted">
            Do primeiro clique ao evento realizado, a GFespaço cuida de cada etapa por você.
          </p>

          <div className="relative mt-12 grid gap-6 md:grid-cols-3">
            {/* Linha conectora entre os passos (desktop) */}
            <div className="absolute inset-x-[16.666%] top-14 hidden h-px bg-line md:block" aria-hidden />
            {[
              { icon: SearchIcon, title: 'Busque o espaço ideal', text: 'Filtre por tipo de evento, data, número de convidados e infraestrutura.' },
              { icon: CalendarCheck, title: 'Reserve com contrato digital', text: 'Pague online com segurança e assine o contrato gerado automaticamente.' },
              { icon: PartyPopper, title: 'Realize seu evento', text: 'Do show à confraternização: cuidamos da burocracia para você focar no que importa.' },
            ].map((step, i) => (
              <div
                key={step.title}
                className="relative flex flex-col items-center rounded-card border border-line bg-white p-6 text-center transition-shadow hover:shadow-lift"
              >
                <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white">
                  <step.icon className="h-6 w-6" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                </span>
                <h3 className="mt-4 text-xl">{step.title}</h3>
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

      {/* SOBRE — o que é a plataforma (texto + destaques) */}
      <section className="border-t border-line bg-surface-alt py-16 sm:py-20">
        <div className="container-page">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            {/* Coluna de texto */}
            <div>
              <p className="micro-label">Sobre a plataforma</p>
              <h2 className="mt-1 text-2xl sm:text-3xl">O que é a GFespaço?</h2>
              <p className="mt-4 text-base leading-relaxed text-content sm:text-lg">
                A <strong>GFespaço</strong> é um marketplace que conecta quem procura um espaço
                para eventos a quem tem um espaço para alugar. Casamentos, festas,
                confraternizações, shows e produções — tudo em um só lugar. Busque, compare e
                reserve online, com contrato digital e pagamento garantido pela plataforma.
              </p>
              <p className="mt-4 text-base leading-relaxed text-content-muted sm:text-lg">
                Tem um espaço? Anuncie gratuitamente e transforme-o em uma nova fonte de renda — a
                burocracia de contrato e cobrança fica por nossa conta.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/buscar">
                  <Button size="lg">
                    Explorar espaços <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/seja-anfitriao">
                  <Button variant="secondary" size="lg">
                    Anunciar meu espaço
                  </Button>
                </Link>
              </div>
            </div>

            {/* Cartão de destaques */}
            <ul className="grid gap-5 rounded-card border border-line bg-white p-6 sm:p-8">
              {[
                { icon: ShieldCheck, title: 'Pagamento garantido', text: 'Seu pagamento fica protegido pela plataforma até a reserva ser confirmada.' },
                { icon: FileText, title: 'Contrato digital', text: 'Gerado e assinado automaticamente a cada reserva, sem papelada.' },
                { icon: SearchIcon, title: 'Busca inteligente', text: 'Filtre por cidade, data, número de convidados e infraestrutura.' },
                { icon: Store, title: 'Anúncio gratuito', text: 'Cadastre seu espaço sem custo e receba reservas com segurança.' },
              ].map((f) => (
                <li key={f.title} className="flex gap-4">
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <f.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg">{f.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-content-muted">{f.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  )
}
