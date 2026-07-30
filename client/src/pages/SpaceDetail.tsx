import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Pagination } from 'swiper/modules'
import { Check, ChevronRight, Grid3x3, MapPin, MessageCircle, Share2, X } from 'lucide-react'
import type { DayState } from '@/components/shared/Calendar'
import { Calendar } from '@/components/shared/Calendar'
import { PriceCalculator } from '@/components/shared/PriceCalculator'
import { GalleryLightbox } from '@/components/shared/GalleryLightbox'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { ReviewCard } from '@/components/cards/ReviewCard'
import { Avatar, Badge, Button, RatingStars, Skeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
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
import 'swiper/css'
import 'swiper/css/pagination'

export default function SpaceDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [endDate, setEndDate] = useState<string | null>(null)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [reviewLimit, setReviewLimit] = useState(4)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [contacting, setContacting] = useState(false)

  const { data, loading } = useAsync(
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
  if (!data?.space) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl">Espaço não encontrado</h1>
        <Link to="/buscar" className="mt-4 inline-block text-primary underline">
          Voltar para a busca
        </Link>
      </div>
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
    <div className="container-page pb-28 pt-4 md:pb-12">
      {/* Breadcrumb */}
      <nav className="mb-3 flex items-center gap-1 text-sm text-content-muted">
        <Link to="/" className="hover:text-content">Início</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link to="/buscar" className="hover:text-content">Buscar</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate text-content">{space.name}</span>
      </nav>

      {/* Galeria */}
      <div className="relative">
        {/* Mobile: carrossel */}
        <div className="md:hidden">
          <Swiper modules={[Pagination]} pagination={{ clickable: true }} className="aspect-[4/3] w-full">
            {space.photos.map((p, i) => (
              <SwiperSlide key={p.id}>
                <img src={p.url} alt={`${space.name} ${i + 1}`} className="h-full w-full object-cover" />
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
        {/* Desktop: grid 1 + 4 (bordas retas) */}
        <div className="hidden grid-cols-4 grid-rows-2 gap-2 md:grid" style={{ height: 420 }}>
          <button
            onClick={() => setLightboxOpen(true)}
            className="col-span-2 row-span-2 overflow-hidden"
          >
            <img src={space.photos[0]?.url} alt={space.name} className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
          </button>
          {space.photos.slice(1, 5).map((p, i) => (
            <button key={p.id} onClick={() => setLightboxOpen(true)} className="overflow-hidden">
              <img src={p.url} alt={`${space.name} ${i + 2}`} className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
            </button>
          ))}
        </div>
        <button
          onClick={() => setLightboxOpen(true)}
          className="absolute bottom-4 right-4 hidden items-center gap-2 rounded-input border border-line bg-white px-3 py-2 text-sm font-medium shadow-lift md:inline-flex"
        >
          <Grid3x3 className="h-4 w-4" /> Ver todas as fotos
        </button>
      </div>

      <div className="mt-8 flex flex-col gap-10 lg:flex-row">
        {/* Conteúdo principal */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-2xl sm:text-3xl">{space.name}</h1>
            <div className="relative flex flex-shrink-0 items-center gap-1">
              <FavoriteButton spaceId={space.id} variant="button" />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShareOpen((o) => !o)}
                aria-label="Compartilhar espaço"
              >
                <Share2 className="h-4 w-4" />
                <span className="hidden sm:inline">Compartilhar</span>
              </Button>

              {/* Dropdown de compartilhamento */}
              {shareOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShareOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-2 w-64 sm:w-72 rounded-card border border-line bg-white p-4 shadow-lift">
                    <p className="text-sm font-medium">Compartilhar este espaço</p>
                    <p className="mt-1 text-xs text-content-muted">
                      Envie o link para seus clientes reservarem direto pelo site.
                    </p>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        readOnly
                        value={`${window.location.origin}/espaco/${space.slug ?? space.id}`}
                        className="flex-1 truncate rounded-input border border-line bg-surface px-3 py-2 text-xs"
                      />
                      <Button
                        size="sm"
                        onClick={async () => {
                          const url = `${window.location.origin}/espaco/${space.slug ?? space.id}`
                          try {
                            await navigator.clipboard.writeText(url)
                          } catch {
                            const input = document.createElement('input')
                            input.value = url
                            document.body.appendChild(input)
                            input.select()
                            document.execCommand('copy')
                            document.body.removeChild(input)
                          }
                          setShareCopied(true)
                          setTimeout(() => setShareCopied(false), 2500)
                        }}
                      >
                        {shareCopied ? (
                          <><Check className="h-3.5 w-3.5" /> Copiado</>
                        ) : (
                          'Copiar'
                        )}
                      </Button>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Confira este espaço para eventos: ${space.name}\n${window.location.origin}/espaco/${space.slug ?? space.id}`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1"
                      >
                        <Button variant="secondary" size="sm" className="w-full text-xs">
                          WhatsApp
                        </Button>
                      </a>
                      <a
                        href={`mailto:?subject=${encodeURIComponent(`Espaço para eventos: ${space.name}`)}&body=${encodeURIComponent(
                          `Olá!\n\nConfira este espaço para eventos:\n${space.name}\n${window.location.origin}/espaco/${space.slug ?? space.id}`,
                        )}`}
                        className="flex-1"
                      >
                        <Button variant="secondary" size="sm" className="w-full text-xs">
                          E-mail
                        </Button>
                      </a>
                      {typeof navigator.share === 'function' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="flex-1 text-xs"
                          onClick={() => {
                            void navigator.share({
                              title: space.name,
                              text: `Confira este espaço para eventos: ${space.name}`,
                              url: `${window.location.origin}/espaco/${space.slug ?? space.id}`,
                            })
                            setShareOpen(false)
                          }}
                        >
                          Mais…
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-content-muted">
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {space.address}, {space.city} – {space.state}
            </span>
            <RatingStars rating={space.rating} count={space.reviewCount} />
          </div>

          {/* Card do anfitrião */}
          {host && (
            <div className="mt-6 flex flex-col gap-3 rounded-card border border-line bg-white p-4 sm:flex-row sm:items-center sm:gap-4">
              <Avatar name="Anfitrião" src={null} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-content">Anfitrião</p>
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
                <Link to={hostPath} className="hidden sm:block">
                  <Button variant="secondary" size="sm">Ver perfil</Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={contacting}
                  onClick={() => void contactHost(host.userId, space.id)}
                >
                  <MessageCircle className="h-4 w-4" /> <span className="hidden sm:inline">Mensagem</span>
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

          <Section title="Disponibilidade">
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
                <Legend className="bg-white border border-line" label="Disponível" />
                <Legend className="bg-error/20" label="Ocupado" />
                <Legend className="bg-primary" label="Selecionado" />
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
                  <LucideIcon name={INFRA_ICONS[type]} className="h-5 w-5 text-accent" />
                  <span className="text-sm">{INFRA_LABELS[type]}</span>
                </div>
              ))}
              {(space.customInfra ?? []).map((item) => (
                <div key={item} className="flex items-center gap-2 text-content">
                  <LucideIcon name="Sparkles" className="h-5 w-5 text-accent" />
                  <span className="text-sm">{item}</span>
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
                <li key={rule.id} className="flex items-center gap-2 text-sm">
                  {rule.isAllowed ? (
                    <Check className="h-4 w-4 text-success" />
                  ) : (
                    <X className="h-4 w-4 text-error" />
                  )}
                  <span className={rule.isAllowed ? 'text-content' : 'text-content-muted line-through'}>
                    {rule.description}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={`Avaliações (${space.reviewCount})`}>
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
          <div className="lg:sticky lg:top-20">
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

      {/* Barra fixa mobile — só enquanto a calculadora não está visível */}
      <div
        className={`fixed inset-x-0 bottom-16 z-30 flex items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 transition-opacity md:hidden ${
          calcVisible ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <div>
          <p className="font-display text-lg font-semibold">{formatBRLShort(startingPrice(space))}</p>
          <p className="text-xs text-content-muted">por período</p>
        </div>
        <Button onClick={() => document.querySelector('#reservar')?.scrollIntoView({ behavior: 'smooth' })}>
          Reservar
        </Button>
      </div>

      <GalleryLightbox
        photos={space.photos}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        alt={space.name}
      />
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 border-t border-line pt-8">
      <h2 className="mb-4 text-xl">{title}</h2>
      {children}
    </section>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-[3px] ${className}`} />
      {label}
    </span>
  )
}

function DetailSkeleton() {
  return (
    <div className="container-page py-6">
      <Skeleton className="h-[420px] w-full" />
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
