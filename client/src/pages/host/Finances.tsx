import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, RefreshCcw } from 'lucide-react'
import type { Transaction, TransactionType } from '@/types'
import { Modal, Select, Skeleton, ErrorState } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatBRL, formatBRLShort, formatShortDate } from '@/utils/format'
import { cn } from '@/utils/cn'

const typeMeta: Record<TransactionType, { label: string; icon: typeof ArrowDownLeft; tone: string }> = {
  PAYMENT: { label: 'Recebimento', icon: ArrowDownLeft, tone: 'text-success' },
  PAYOUT: { label: 'Saque', icon: ArrowUpRight, tone: 'text-content' },
  REFUND: { label: 'Reembolso', icon: RefreshCcw, tone: 'text-error' },
}

const statusLabel: Record<Transaction['status'], string> = {
  COMPLETED: 'Concluído',
  PENDING: 'Pendente',
  FAILED: 'Falhou',
  CANCELLED: 'Cancelado',
}

type RangeKey = 'all' | 'month' | 'custom'

export default function Finances() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [filter, setFilter] = useState<string>('all')
  const [range, setRange] = useState<RangeKey>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [detail, setDetail] = useState<Transaction | null>(null)

  const { data: metrics } = useAsync(() => api.host.metrics(hostId), [hostId])
  const { data: txs, loading, error: loadError, reload } = useAsync(() => api.host.transactions(hostId), [hostId])

  const all = txs ?? []

  // Filtro por período (mês atual / intervalo personalizado / tudo).
  const inRange = (t: Transaction) => {
    const d = t.createdAt.slice(0, 10)
    if (range === 'month') return d.slice(0, 7) === new Date().toISOString().slice(0, 7)
    if (range === 'custom') return (!from || d >= from) && (!to || d <= to)
    return true
  }
  const filtered = all
    .filter(inRange)
    .filter((t) => filter === 'all' || t.type === filter)

  // Recebido (líquido) = recebimentos concluídos + reembolsos JÁ ESTORNADOS
  // (REFUND concluído tem netAmount negativo). Estorno pendente ainda não voltou ao
  // cliente, então não abate a receita.
  const totalReceived = all
    .filter((t) => t.status === 'COMPLETED' && (t.type === 'PAYMENT' || t.type === 'REFUND'))
    .reduce((sum, t) => sum + t.netAmount, 0)
  // Total efetivamente devolvido ao cliente (reembolsos concluídos).
  const totalRefunds = all
    .filter((t) => t.type === 'REFUND' && t.status === 'COMPLETED')
    .reduce((sum, t) => sum + Math.abs(t.netAmount), 0)

  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-3xl">Financeiro</h1>
      <p className="text-content-muted">Acompanhe seus recebimentos e reembolsos.</p>

      {/* Resumo */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {metrics ? (
          <>
            <SummaryCard label="Recebido (líquido)" value={formatBRL(totalReceived)} highlight />
            <SummaryCard label="Recebido no mês" value={formatBRL(metrics.monthRevenue)} />
            <SummaryCard label="Reembolsos" value={formatBRL(totalRefunds)} />
          </>
        ) : (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        )}
      </div>

      {/* Transações */}
      <div className="mt-6 rounded-card border border-line bg-white">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg">Transações</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                aria-label="Período"
                options={[
                  { value: 'all', label: 'Todo o período' },
                  { value: 'month', label: 'Mês atual' },
                  { value: 'custom', label: 'Personalizado' },
                ]}
                value={range}
                onChange={(e) => setRange(e.target.value as RangeKey)}
              />
            </div>
            <div className="w-44">
              <Select
                aria-label="Tipo de transação"
                options={[
                  { value: 'all', label: 'Todos os tipos' },
                  { value: 'PAYMENT', label: 'Recebimentos' },
                  { value: 'REFUND', label: 'Reembolsos' },
                ]}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          </div>
        </div>

        {range === 'custom' && (
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface-alt/40 px-4 py-3">
            <label className="text-sm">
              <span className="mb-1 block text-content-muted">De</span>
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                className="h-11 rounded-input border-[1.5px] border-line-strong px-2 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-content-muted">Até</span>
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                className="h-11 rounded-input border-[1.5px] border-line-strong px-2 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
              />
            </label>
          </div>
        )}

        {loadError ? (
          <ErrorState onRetry={reload} />
        ) : loading ? (
          <Skeleton className="m-4 h-40" />
        ) : (
          <>
            {/* Tabela desktop */}
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-line text-left text-content-muted">
                  <Th>Nº</Th>
                  <Th>Data</Th>
                  <Th>Descrição</Th>
                  <Th>Tipo</Th>
                  <Th className="text-right">Bruto</Th>
                  <Th className="text-right">Comissão</Th>
                  <Th className="text-right">Líquido</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Detalhes</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setDetail(t)}
                    className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-alt/60"
                  >
                    {/* Número sequencial da migration 0046 — é por ele que se cita
                        um lançamento numa conferência; o id é UUID. */}
                    <Td className="font-mono text-content-muted">{t.numero != null ? `#${t.numero}` : '—'}</Td>
                    <Td>{formatShortDate(t.createdAt)}</Td>
                    <Td>{t.description}</Td>
                    <Td>{typeMeta[t.type].label}</Td>
                    <Td className="text-right">{formatBRLShort(t.amount)}</Td>
                    <Td className="text-right text-content-muted">{t.platformFee ? `– ${formatBRLShort(t.platformFee)}` : '—'}</Td>
                    <Td className={`text-right font-medium ${t.netAmount < 0 ? 'text-error' : ''}`}>
                      {t.netAmount < 0 ? '−' : '+'}
                      {formatBRLShort(Math.abs(t.netAmount))}
                      <span className="sr-only">{t.netAmount < 0 ? ' (débito)' : ' (crédito)'}</span>
                    </Td>
                    <Td>{statusLabel[t.status]}</Td>
                    <Td className="text-right text-sm font-medium text-primary">Ver</Td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Cards mobile */}
            <ul className="divide-y divide-line md:hidden">
              {filtered.map((t) => {
                const Meta = typeMeta[t.type]
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setDetail(t)}
                      className="flex w-full items-center gap-3 p-4 text-left hover:bg-surface-alt/60"
                    >
                      <span className={`flex h-9 w-9 items-center justify-center rounded-full bg-surface-alt ${Meta.tone}`}>
                        <Meta.icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{t.description}</p>
                        <p className="text-xs text-content-muted">
                          {t.numero != null && <span className="font-mono">#{t.numero} · </span>}
                          {formatShortDate(t.createdAt)} · {statusLabel[t.status]}
                        </p>
                      </div>
                      <span className={`text-sm font-medium ${t.netAmount < 0 ? 'text-error' : 'text-content'}`}>
                        {t.netAmount < 0 ? '−' : '+'}
                        {formatBRLShort(Math.abs(t.netAmount))}
                        <span className="sr-only">{t.netAmount < 0 ? ' (débito)' : ' (crédito)'}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Detalhes da transação">
        {detail && (
          <div className="space-y-5">
            {/* Cabeçalho: tipo + valor líquido em destaque */}
            <div className="flex items-center gap-3 rounded-card border border-line bg-surface-alt/50 p-4">
              <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white ${typeMeta[detail.type].tone}`}>
                {(() => {
                  const Icon = typeMeta[detail.type].icon
                  return <Icon className="h-5 w-5" />
                })()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-content-muted">{typeMeta[detail.type].label}</p>
                <p className="truncate font-medium text-content">{detail.description}</p>
              </div>
              <div className="text-right">
                <p className={`font-display text-xl font-semibold ${detail.netAmount < 0 ? 'text-error' : 'text-content'}`}>
                  {detail.netAmount < 0 ? '−' : '+'}{formatBRLShort(Math.abs(detail.netAmount))}
                </p>
                <span className={`mt-0.5 inline-block rounded-badge px-2 py-0.5 text-xs font-medium ${
                  detail.status === 'COMPLETED' ? 'bg-success-soft text-success'
                    : detail.status === 'PENDING' ? 'bg-accent-soft text-accent-strong'
                    : 'bg-error-soft text-error'
                }`}>
                  {statusLabel[detail.status]}
                </span>
              </div>
            </div>

            {/* Metadados */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <DetailRow label="Data" value={formatShortDate(detail.createdAt)} />
              <DetailRow label="Tipo" value={typeMeta[detail.type].label} />
            </dl>

            {/* Composição do valor */}
            <div className="rounded-card border border-line">
              <p className="border-b border-line px-4 py-2.5 text-sm font-medium text-content">Composição</p>
              <dl className="space-y-3 p-4 text-sm">
                <DetailRow label="Valor bruto" value={formatBRL(detail.amount)} />
                <DetailRow
                  label="Comissão da plataforma"
                  value={detail.platformFee ? `– ${formatBRL(detail.platformFee)}` : '—'}
                />
                <DetailRow
                  label="Taxa Mercado Pago"
                  value={detail.mpFee ? `– ${formatBRL(detail.mpFee)}` : '—'}
                />
                <div className="border-t border-line pt-3">
                  <DetailRow
                    label="Valor líquido"
                    value={formatBRL(detail.netAmount)}
                    strong
                    tone={detail.netAmount < 0 ? 'text-error' : undefined}
                  />
                </div>
              </dl>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function DetailRow({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-content-muted">{label}</dt>
      <dd className={cn('text-right', strong && 'font-semibold', tone)}>{value}</dd>
    </div>
  )
}

function SummaryCard({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-card border p-4 ${highlight ? 'border-content bg-content text-white' : 'border-line bg-white'}`}>
      <p className={`text-sm ${highlight ? 'text-white/70' : 'text-content-muted'}`}>{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
    </div>
  )
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 font-medium ${className}`}>{children}</th>
}
function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 ${className}`}>{children}</td>
}
