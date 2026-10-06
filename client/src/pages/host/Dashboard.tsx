import { useState } from 'react'
import {
  CalendarCheck,
  CalendarDays,
  CalendarX,
  ChevronRight,
  Clock,
  FileText,
  Link as LinkIcon,
  Megaphone,
  Share2,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Button, Skeleton, LinkButton, StatCard, ErrorState, PageHeader } from '@/components/ui'
import { chartColors } from '@/lib/chartColors'
import { BookingDetailsModal } from '@/components/host/BookingDetailsModal'
import { WelcomeOfferBanner } from '@/components/host/WelcomeOfferBanner'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import type { Booking } from '@/types'
import { formatBRLShort, formatLongDate } from '@/utils/format'
import { BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES, PERIOD_LABELS } from '@/utils/constants'

type BookingBundle = { booking: Booking; space: Awaited<ReturnType<typeof api.spaces.getById>>; client: Awaited<ReturnType<typeof api.users.getById>> }

export default function Dashboard() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [selected, setSelected] = useState<BookingBundle | null>(null)

  const { data: metrics, error: metricsError, reload: reloadMetrics } = useAsync(() => api.host.metrics(hostId), [hostId])
  const { data: bundle } = useAsync(async () => {
    const bookings = await api.bookings.byHost(hostId)
    const spaces = await Promise.all(bookings.map((b) => api.spaces.getById(b.spaceId)))
    const clients = await Promise.all(bookings.map((b) => api.users.getById(b.clientId)))
    return bookings.map((b, i) => ({ booking: b, space: spaces[i], client: clients[i] }))
  }, [hostId])

  // Separa por status: próximas (confirmadas), pendentes e canceladas.
  const upcoming = bundle?.filter((x) => x.booking.status === 'CONFIRMED' || x.booking.status === 'COMPLETED') ?? []
  const pendingList = bundle?.filter((x) => x.booking.status === 'PENDING') ?? []
  const cancelledList = bundle?.filter((x) => x.booking.status === 'CANCELLED') ?? []

  return (
    <div>
      <PageHeader title="Painel" description="Acompanhe reservas e receita dos seus espaços." />
      {user && <WelcomeOfferBanner hostId={user.id} />}

      {/* KPIs — os mais importantes primeiro */}
      {metricsError ? (
        <ErrorState onRetry={reloadMetrics} className="mt-6 rounded-card border border-line bg-white" />
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-3">
          {metrics ? (
            <>
              <StatCard icon={TrendingUp} label="Receita do mês" value={formatBRLShort(metrics.monthRevenue)} />
              <StatCard icon={CalendarDays} label="Reservas no mês" value={String(metrics.monthBookings)} />
              <StatCard icon={CalendarCheck} label="Reservas ativas" value={String(metrics.totalBookings)} />
              <StatCard icon={Clock} label="Aguardando pagamento" value={String(metrics.pendingBookings)} />
              <StatCard icon={CalendarX} label="Canceladas" value={String(metrics.cancelledBookings)} />
              <StatCard
                icon={Star}
                label="Avaliação média"
                value={metrics.averageRating > 0 ? metrics.averageRating.toFixed(1).replace('.', ',') : '—'}
              />
            </>
          ) : (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Gráfico */}
        <section className="rounded-card border border-line bg-white p-5 lg:col-span-3">
          <h2 className="mb-4 text-lg font-semibold">Receita dos últimos 6 meses</h2>
          {metrics ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={metrics.revenueByMonth} margin={{ left: -10, right: 8 }}>
                <CartesianGrid stroke={chartColors.grid} vertical={false} />
                <XAxis dataKey="month" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip
                  formatter={(value) => [formatBRLShort(value as number), 'Receita']}
                  contentStyle={{ borderRadius: 12, border: `1px solid ${chartColors.tooltipBorder}`, fontSize: 13, color: chartColors.text }}
                />
                <Area type="monotone" dataKey="revenue" name="Receita" stroke={chartColors.series} strokeWidth={2.5} fill={chartColors.seriesFill} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Skeleton className="h-64" />
          )}
        </section>

        {/* Próximas reservas */}
        <div className="lg:col-span-2">
          <BookingListCard
            title="Próximas reservas"
            emptyText="Nenhuma reserva futura."
            items={upcoming}
            onSelect={setSelected}
          />
        </div>
      </div>

      {/* Pendentes e canceladas */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BookingListCard
          title="Reservas pendentes"
          emptyText="Nenhuma reserva aguardando pagamento."
          items={pendingList}
          onSelect={setSelected}
        />
        <BookingListCard
          title="Reservas canceladas"
          emptyText="Nenhuma reserva cancelada."
          items={cancelledList}
          onSelect={setSelected}
        />
      </div>

      <BookingDetailsModal
        open={!!selected}
        onClose={() => setSelected(null)}
        booking={selected?.booking ?? null}
        spaceName={selected?.space?.name}
        space={selected?.space ?? undefined}
        clientName={selected?.client?.name}
      />

      {/* Maximize suas reservas — vantagens de trazer clientes para o site */}
      <section className="mt-8 rounded-modal border border-accent/30 bg-accent/[0.06] p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl">Maximize suas reservas</h2>
            <p className="mt-1 text-sm text-content-muted">
              Traga seus clientes para o GFespaço e ganhe mais com cada evento.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AdvantageCard
            icon={<Shield className="h-5 w-5" />}
            title="Pagamento garantido"
            description="O valor é processado pelo Mercado Pago antes do evento. Sem risco de calote ou cancelamento sem aviso."
          />
          <AdvantageCard
            icon={<FileText className="h-5 w-5" />}
            title="Contrato digital automático"
            description="Contrato gerado na hora com dados da reserva, assinatura eletrônica e validade jurídica. Zero burocracia."
          />
          <AdvantageCard
            icon={<Star className="h-5 w-5" />}
            title="Avaliações verificadas"
            description="Clientes que reservam pelo site podem avaliar seu espaço. Mais avaliações = mais confiança = mais reservas."
          />
          <AdvantageCard
            icon={<TrendingUp className="h-5 w-5" />}
            title="Ranking de busca"
            description="Espaços com mais reservas pelo site ficam melhor posicionados nas buscas. Cada reserva conta pontos."
          />
        </div>

        {/* CTAs de ação */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-card border border-line bg-white p-5">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <LinkIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Link de pagamento</p>
              <p className="text-sm text-content-muted">
                Cliente veio por fora? Gere um link e ele paga pelo site com segurança.
              </p>
            </div>
            <LinkButton to="/anfitriao/link-pagamento" variant="secondary" size="sm">
                Gerar <ChevronRight className="h-4 w-4" />
              </LinkButton>
          </div>

          <div className="flex items-center gap-4 rounded-card border border-line bg-white p-5">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Share2 className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Compartilhe seu espaço</p>
              <p className="text-sm text-content-muted">
                Divulgue o link do seu espaço para clientes reservarem direto pelo site.
              </p>
            </div>
            <LinkButton to="/anfitriao/espacos" variant="secondary" size="sm">
                Ver espaços <ChevronRight className="h-4 w-4" />
              </LinkButton>
          </div>
        </div>

        {/* Dica educacional */}
        <div className="mt-4 rounded-card border border-line bg-white p-5">
          <div className="flex items-start gap-3">
            <Megaphone className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent" />
            <div>
              <p className="font-medium text-content">
                Dica: cadastro e publicação são 100% gratuitos
              </p>
              <p className="mt-1 text-sm leading-relaxed text-content-muted">
                Você só paga a taxa de 12% quando efetivamente alugar seu espaço por aqui.
                Sem mensalidade, sem taxa de publicação, sem surpresas.
                Quanto mais reservas pelo site, maior sua visibilidade e suas chances de
                receber novos clientes organicamente.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function BookingListCard({
  title,
  emptyText,
  items,
  onSelect,
}: {
  title: string
  emptyText: string
  items: BookingBundle[]
  onSelect: (x: BookingBundle) => void
}) {
  return (
    <section className="rounded-card border border-line bg-white p-5">
      <h2 className="mb-4 text-lg">{title}</h2>
      <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
        {items.length ? (
          items.map((x) => (
            <BookingRow
              key={x.booking.id}
              title={x.space?.name ?? 'Espaço'}
              date={formatLongDate(x.booking.date)}
              period={PERIOD_LABELS[x.booking.period]}
              status={x.booking.status}
              client={x.client?.name ?? 'Cliente'}
              guests={x.booking.guestsCount}
              total={formatBRLShort(x.booking.totalPrice)}
              onDetails={() => onSelect(x)}
            />
          ))
        ) : (
          <p className="text-sm text-content-muted">{emptyText}</p>
        )}
      </div>
    </section>
  )
}

function BookingRow({
  title,
  date,
  period,
  status,
  client,
  guests,
  total,
  onDetails,
}: {
  title: string
  date: string
  period: string
  status: keyof typeof BOOKING_STATUS_LABELS
  client: string
  guests: number
  total: string
  onDetails: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-input border border-line">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 p-3 text-left hover:bg-surface-alt/60"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-content-muted">{date} · {period}</p>
        </div>
        <span className={`rounded-badge px-2 py-0.5 text-xs font-medium ${BOOKING_STATUS_STYLES[status]}`}>
          {BOOKING_STATUS_LABELS[status]}
        </span>
      </button>
      {open && (
        <div className="border-t border-line p-3">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-content-muted">Cliente</dt><dd>{client}</dd></div>
            <div className="flex justify-between"><dt className="text-content-muted">Convidados</dt><dd>{guests}</dd></div>
            <div className="flex justify-between"><dt className="text-content-muted">Valor</dt><dd className="font-medium">{total}</dd></div>
          </dl>
          <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={onDetails}>
            Detalhes
          </Button>
        </div>
      )}
    </div>
  )
}

function AdvantageCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
        {icon}
      </span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-content-muted">{description}</p>
    </div>
  )
}
