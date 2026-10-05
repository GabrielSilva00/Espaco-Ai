import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronRight, MapPin, MessageCircle, SearchX, Star, X } from 'lucide-react'
import type { DayState } from '@/components/shared/Calendar'
import { Calendar } from '@/components/shared/Calendar'
import { PriceCalculator } from '@/components/shared/PriceCalculator'
import { GalleryLightbox } from '@/components/shared/GalleryLightbox'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { ReviewCard } from '@/components/cards/ReviewCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Avatar, Badge, Button, ErrorState, LinkButton, Skeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { useStickyTop } from '@/hooks/useStickyTop'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services'
import {
  EVENT_TYPE_LABELS,
  INFRA_ICONS,
  INFRA_LABELS,
  PERIOD_LABELS,
} from '@/utils/constants'
import { formatBRLShort } from '@/utils/format'
import { availablePeriods, startingPrice } from '@/utils/pricing'
import { isHostVerified } from '@/utils/hostVerification'
import type { EventType } from '@/types'
import { Gallery } from './space-detail/Gallery'
import { ShareMenu } from './space-detail/ShareMenu'

export default function SpaceDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [endDate, setEndDate] = useState<string | null>(null)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [reviewLimit, setReviewLimit] = useState(4)
  const [contacting, setContacting] = useState(false)

  const { data, loading, error, reload } = useAsync(
    async () => {
      // O parâmetro da URL pode ser o slug canônico ou (links antigos) o UUID.
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      const space = isUuid ? await api.spaces.getById(id) : await api.spaces.getBySlug(id)
      if (!space) return null
      const [reviews, occupancy, host, hostUser] = await Promise.all([
        api.reviews.bySpace(space.id),
        api.spaces.occupancy(space.id),
        api.host.profile(space.hostId),
        api.users.getById(space.hostId),
      ])
      return { space, reviews, occupancy, host, hostUser }
    },
    [id],
  )

  // Redireciona para a URL canônica com slug (ex.: quando se chega pelo UUID antigo).
  useEffect(() => {
    if (data?.space?.slug && data.space.slug !== id) {
      navigate(`/espaco/${data.space.slug}`, { replace: true })
    }
  }, [data, id, navigate])

  // Barra fixa mobile serve só de gatilho: some quando a calculadora entra em
  // viewport, evitando dois CTAs "Reservar" simultâneos (e sobreposição do form).
  const calcRef = useRef<HTMLElement>(null)
  // Card de reserva fixo, mas sempre visível por inteiro (mesmo se for mais alto que a tela)
  const sticky = useStickyTop(96)
  const [calcVisible, setCalcVisible] = useState(false)
  useEffect(() => {
    const el = calcRef.current
    if (!el) return
    const obs = new IntersectionObserver(([entry]) => setCalcVisible(entry.isIntersecting), {
      threshold: 0.15,
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [data])

  // Só marca como indisponível o dia TOTALMENTE ocupado (reserva de dia inteiro
  // ou bloqueio). Dias com apenas um período tomado seguem selecionáveis — o
  // cliente escolhe um período livre no seletor por dia.
  const dayStates = useMemo<Record<string, DayState>>(() => {
    const map: Record<string, DayState> = {}
    if (!data) return map
    for (const o of data.occupancy) {
      if (o.period === 'FULL_DAY') map[o.date] = 'blocked'
    }
    return map
  }, [data])

  const contactHost = async (hostId: string, spaceId: string) => {
    if (!user) {
      navigate('/entrar', { state: { from: { pathname: `/espaco/${spaceId}` } } })
      return
    }
    setContacting(true)
    try {
      const conv = await api.messages.getOrCreate(user.id, hostId, spaceId)
      navigate(`/mensagens?conversa=${conv.id}`)
    } finally {
      setContacting(false)
    }
  }

  if (loading) return <DetailSkeleton />
  if (error) return <ErrorState onRetry={reload} className="container-page py-24" />
  if (!data?.space) {
    return (
      <EmptyState
        icon={SearchX}
        title="Espaço não encontrado"
        description="O anúncio pode ter sido removido ou o link está incorreto."
        className="py-24"
        action={<LinkButton to="/buscar">Ver outros espaços</LinkButton>}
      />
    )
  }

  const { space, reviews, host, hostUser } = data
  const hostPath = `/anfitriao/${hostUser?.slug ?? host?.userId ?? ''}`
  const acceptsAny = space.eventTypes.includes('ANY')
  const notAccepted = acceptsAny
    ? []
    : (Object.keys(EVENT_TYPE_LABELS) as EventType[]).filter(
        (t) => t !== 'ANY' && !space.eventTypes.includes(t),
      )
  const offeredPeriods = availablePeriods(space)

  return (
    <div className="container-page pb-32 pt-4 md:pb-16">
      {/* Breadcrumb */}
      <nav aria-label="Você está em" className="mb-4 hidden items-center gap-1 text-sm text-content-muted sm:flex">
        <Link to="/" className="hover:text-content">Início</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <Link to="/buscar" className="hover:text-content">Buscar</Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        <span aria-current="page" className="truncate text-content">{space.name}</span>
      </nav>

      <Gallery space={space} onOpen={setLightboxIndex} />

      <div className="mt-6 flex flex-col gap-10 lg:mt-10 lg:flex-row lg:gap-16">
        {/* Conteúdo principal */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl font-semibold sm:text-3xl">{space.name}</h1>
            <div className="-mr-2 flex flex-shrink-0 items-center">
              <ShareMenu space={space} />
              <FavoriteButton spaceId={space.id} variant="button" />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-content-muted">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden />
              {space.city}, {space.state}
            </span>
            {space.reviewCount > 0 && (
              <a href="#avaliacoes" className="flex items-center gap-1 font-semibold text-content hover:underline">
                <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
                {space.rating.toFixed(1).replace('.', ',')}
                <span className="font-normal text-content-muted">({space.reviewCount} avaliações)</span>
              </a>
            )}
            <span>Até {space.capacityStanding} pessoas</span>
          </div>

          {/* Card do anfitrião */}
          {host && (
            <div className="mt-6 flex flex-col gap-3 rounded-card bg-surface-alt p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
              <Avatar name="Anfitrião" src={null} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-content">Anfitrião</p>
                  {isHostVerified(host) && (
                    <Badge tone="success">
                      <Check className="h-3 w-3" /> Verificado
                    </Badge>
                  )}
                  {host.isSuperHost && <Badge tone="accent">Superanfitrião</Badge>}
                </div>
                <p className="text-sm text-content-muted">
                  {space.bookingCount > 0
                    ? `${space.bookingCount} ${space.bookingCount === 1 ? 'aluguel realizado' : 'aluguéis realizados'} · `
                    : ''
                  }
                  {host.eventCount} eventos · {host.responseRate}% de resposta · {host.responseTime}
                </p>
                {offeredPeriods.length > 0 && (
                  <p className="mt-1 text-xs text-content-muted">
                    {offeredPeriods
                      .map((p) => `${PERIOD_LABELS[p.period]}: ${p.checkIn ?? '—'}–${p.checkOut ?? '—'}`)
                      .join(' · ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <LinkButton to={hostPath} variant="soft" size="sm" className="bg-white">
                  Ver perfil
                </LinkButton>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={contacting}
                  onClick={() => void contactHost(host.userId, space.id)}
                >
                  <MessageCircle className="h-4 w-4" aria-hidden /> Enviar mensagem
                </Button>
              </div>
            </div>
          )}

          <Section title="Sobre o espaço">
            <p className="leading-relaxed text-content-muted">{space.description}</p>
          </Section>

          {space.videoUrl && (
            <Section title="Vídeo">
              <video
                src={space.videoUrl}
                controls
                className="w-full rounded-card border border-line bg-black"
              />
            </Section>
          )}

          <Section id="disponibilidade" title="Disponibilidade">
            <div className="max-w-md">
              {space.allowsMultiDay ? (
                <Calendar
                  mode="range"
                  rangeStart={selectedDate}
                  rangeEnd={endDate}
                  dayStates={dayStates}
                  maxDays={space.maxRentalDays}
                  onSelectRange={(start, end) => {
                    setSelectedDate(start)
                    setEndDate(end)
                  }}
                />
              ) : (
                <Calendar
                  selected={selectedDate}
                  dayStates={dayStates}
                  onSelect={(iso) => {
                    setSelectedDate(iso || null)
                    setEndDate(null)
                  }}
                />
              )}
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-content-muted">
                <Legend className="border border-line bg-white" label="Disponível" />
                <Legend className="bg-error/20" label="Ocupado" />
                <Legend className="bg-accent" label="Selecionado" />
              </div>
              {space.allowsMultiDay && (
                <p className="mt-2 text-xs text-content-muted">
                  Este espaço permite reservar mais de um dia{space.maxRentalDays ? ` (máx. ${space.maxRentalDays} dias)` : ''}: clique na data de início e depois na de fim.
                </p>
              )}
            </div>
          </Section>

          <Section title="Infraestrutura">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {space.infra.map((type) => (
                <div key={type} className="flex items-center gap-2 text-content">
                  <LucideIcon name={INFRA_ICONS[type]} className="h-5 w-5 text-content-muted" />
                  <span>{INFRA_LABELS[type]}</span>
                </div>
              ))}
              {(space.customInfra ?? []).map((item) => (
                <div key={item} className="flex items-center gap-2 text-content">
                  <LucideIcon name="Sparkles" className="h-5 w-5 text-content-muted" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Eventos aceitos">
            <div className="flex flex-wrap gap-2">
              {acceptsAny ? (
                <Badge tone="success">
                  <Check className="h-3 w-3" /> Aceita outros tipos de evento
                </Badge>
              ) : (
                space.eventTypes.map((t) => (
                  <Badge key={t} tone="success">
                    <Check className="h-3 w-3" /> {EVENT_TYPE_LABELS[t]}
                  </Badge>
                ))
              )}
              {notAccepted.map((t) => (
                <Badge key={t} tone="error">
                  <X className="h-3 w-3" /> {EVENT_TYPE_LABELS[t]}
                </Badge>
              ))}
            </div>
          </Section>

          <Section title="Regras da casa">
            <ul className="space-y-2">
              {space.rules.map((rule) => (
                <li key={rule.id} className="flex items-center gap-2.5">
                  {rule.isAllowed ? (
                    <Check className="h-4 w-4 flex-shrink-0 text-success" aria-label="Permitido" />
                  ) : (
                    <X className="h-4 w-4 flex-shrink-0 text-error" aria-label="Não permitido" />
                  )}
                  <span className={rule.isAllowed ? 'text-content' : 'text-content-muted line-through'}>
                    {rule.description}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="avaliacoes" title={`Avaliações (${space.reviewCount})`}>
            <div className="grid gap-4 sm:grid-cols-2">
              {reviews.slice(0, reviewLimit).map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </div>
            {reviewLimit < reviews.length && (
              <Button variant="secondary" className="mt-4" onClick={() => setReviewLimit((l) => l + 4)}>
                Ver mais avaliações
              </Button>
            )}
          </Section>

          <Section title="Localização">
            <div className="overflow-hidden rounded-card border border-line">
              <iframe
                title="Mapa do espaço"
                className="h-72 w-full"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${space.lng - 0.01}%2C${space.lat - 0.01}%2C${space.lng + 0.01}%2C${space.lat + 0.01}&layer=mapnik&marker=${space.lat}%2C${space.lng}`}
              />
            </div>
            <p className="mt-2 text-sm text-content-muted">
              Localização aproximada. O endereço exato é compartilhado após a confirmação da reserva.
            </p>
          </Section>
        </div>

        {/* Calculadora — sticky no desktop */}
        <aside ref={calcRef} id="reservar" className="lg:w-[360px] lg:flex-shrink-0">
          <div ref={sticky.ref} className="lg:sticky" style={{ top: sticky.top }}>
            <PriceCalculator
              space={space}
              date={selectedDate}
              endDate={endDate}
              occupancy={data.occupancy}
              onRequestDate={() =>
                document.querySelector('#reservar')?.scrollIntoView({ behavior: 'smooth' })
              }
            />
          </div>
        </aside>
      </div>

      {/* Barra fixa mobile (acima da tab bar) — some quando a calculadora está na tela,
          para não haver dois CTAs "Reservar" ao mesmo tempo */}
      <div
        className={`fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-3 border-t border-line bg-white px-5 py-3 shadow-bar transition-[opacity,transform] duration-base ease-soft md:hidden ${
          calcVisible ? 'pointer-events-none translate-y-2 opacity-0' : 'opacity-100'
        }`}
        aria-hidden={calcVisible}
      >
        <div>
          <p className="text-md font-bold">
            {formatBRLShort(startingPrice(space))} <span className="text-sm font-normal text-content-muted">/ período</span>
          </p>
          <p className="text-sm text-content-muted">{selectedDate ? 'Data escolhida: veja o total' : 'Escolha uma data'}</p>
        </div>
        <Button
          size="lg"
          tabIndex={calcVisible ? -1 : undefined}
          onClick={() => document.querySelector('#reservar')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Reservar
        </Button>
      </div>

      <GalleryLightbox
        photos={space.photos}
        open={lightboxIndex !== null}
        initialIndex={lightboxIndex ?? 0}
        onClose={() => setLightboxIndex(null)}
        alt={space.name}
      />
    </div>
  )
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-10 scroll-mt-24 border-t border-line pt-10">
      <h2 className="mb-5 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded ${className}`} />
      {label}
    </span>
  )
}

function DetailSkeleton() {
  return (
    <div className="container-page py-6">
      <Skeleton className="aspect-[4/3] w-full md:aspect-[2.4/1]" />
      <div className="mt-8 flex gap-10">
        <div className="flex-1 space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="hidden h-96 w-[360px] lg:block" />
      </div>
    </div>
  )
}
