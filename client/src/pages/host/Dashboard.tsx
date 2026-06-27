import { useState } from 'react'
import { CalendarDays, Star, TrendingUp, Users } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatBRLShort, formatLongDate } from '@/utils/format'
import { BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES, PERIOD_LABELS } from '@/utils/constants'

export default function Dashboard() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''

  const { data: metrics } = useAsync(() => api.host.metrics(hostId), [hostId])
  const { data: bundle } = useAsync(async () => {
    const bookings = await api.bookings.upcomingForHost(hostId)
    const spaces = await Promise.all(bookings.map((b) => api.spaces.getById(b.spaceId)))
    const clients = await Promise.all(bookings.map((b) => api.users.getById(b.clientId)))
    return bookings.map((b, i) => ({ booking: b, space: spaces[i], client: clients[i] }))
  }, [hostId])

  return (
    <div>
      <h1 className="text-2xl">Painel</h1>
      <p className="text-content-muted">Acompanhe o desempenho dos seus espaços.</p>

      {/* KPIs */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics ? (
          <>
            <Kpi icon={<CalendarDays className="h-5 w-5" />} label="Total de reservas" value={String(metrics.totalBookings)} />
            <Kpi icon={<TrendingUp className="h-5 w-5" />} label="Receita do mês" value={formatBRLShort(metrics.monthRevenue)} />
            <Kpi icon={<Users className="h-5 w-5" />} label="Taxa de ocupação" value={`${metrics.occupancyRate}%`} />
            <Kpi icon={<Star className="h-5 w-5" />} label="Avaliação média" value={metrics.averageRating.toFixed(1)} />
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Gráfico */}
        <section className="rounded-card border border-line bg-white p-5 lg:col-span-3">
          <h2 className="mb-4 text-lg">Receita dos últimos 6 meses</h2>
          {metrics ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={metrics.revenueByMonth} margin={{ left: -10, right: 8 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C4956A" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#C4956A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD7" vertical={false} />
                <XAxis dataKey="month" stroke="#8C8279" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#8C8279" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip
                  formatter={(value) => formatBRLShort(value as number)}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E5DFD7', fontSize: 13 }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#2C1810" strokeWidth={2} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Skeleton className="h-64" />
          )}
        </section>

        {/* Próximas reservas */}
        <section className="rounded-card border border-line bg-white p-5 lg:col-span-2">
          <h2 className="mb-4 text-lg">Próximas reservas</h2>
          <div className="space-y-2">
            {bundle?.length ? (
              bundle.map((x) => (
                <ExpandableBooking
                  key={x.booking.id}
                  title={x.space?.name ?? 'Espaço'}
                  client={x.client?.name ?? 'Cliente'}
                  date={formatLongDate(x.booking.date)}
                  period={PERIOD_LABELS[x.booking.period]}
                  guests={x.booking.guestsCount}
                  total={formatBRLShort(x.booking.totalPrice)}
                  status={x.booking.status}
                />
              ))
            ) : (
              <p className="text-sm text-content-muted">Nenhuma reserva futura.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-input bg-surface-alt text-accent">
        {icon}
      </span>
      <p className="mt-3 font-display text-2xl font-semibold">{value}</p>
      <p className="text-sm text-content-muted">{label}</p>
    </div>
  )
}

function ExpandableBooking({
  title,
  client,
  date,
  period,
  guests,
  total,
  status,
}: {
  title: string
  client: string
  date: string
  period: string
  guests: number
  total: string
  status: keyof typeof BOOKING_STATUS_LABELS
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-input border border-line">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 p-3 text-left">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-content-muted">{date} · {period}</p>
        </div>
        <span className={`rounded-badge px-2 py-0.5 text-xs font-medium ${BOOKING_STATUS_STYLES[status]}`}>
          {BOOKING_STATUS_LABELS[status]}
        </span>
      </button>
      {open && (
        <dl className="space-y-1 border-t border-line p-3 text-sm">
          <div className="flex justify-between"><dt className="text-content-muted">Cliente</dt><dd>{client}</dd></div>
          <div className="flex justify-between"><dt className="text-content-muted">Convidados</dt><dd>{guests}</dd></div>
          <div className="flex justify-between"><dt className="text-content-muted">Valor</dt><dd className="font-medium">{total}</dd></div>
        </dl>
      )}
    </div>
  )
}
