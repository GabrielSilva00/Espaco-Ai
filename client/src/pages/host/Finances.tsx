import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, RefreshCcw } from 'lucide-react'
import type { Transaction, TransactionType } from '@/types'
import { Modal, Select, Skeleton } from '@/components/ui'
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

export default function Finances() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [filter, setFilter] = useState<string>('all')
  const [detail, setDetail] = useState<Transaction | null>(null)

  const { data: metrics } = useAsync(() => api.host.metrics(hostId), [hostId])
  const { data: txs, loading } = useAsync(() => api.host.transactions(hostId), [hostId])

  const filtered = (txs ?? []).filter((t) => filter === 'all' || t.type === filter)

  // Total efetivamente recebido = recebimentos concluídos (líquido, já sem comissão).
  const totalReceived = (txs ?? [])
    .filter((t) => t.type === 'PAYMENT' && t.status === 'COMPLETED')
    .reduce((sum, t) => sum + t.netAmount, 0)

  return (
    <div>
      <h1 className="text-2xl">Financeiro</h1>
      <p className="text-content-muted">Acompanhe seus recebimentos e saques.</p>

      {/* Resumo */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {metrics ? (
          <>
            <SummaryCard label="Recebido (líquido)" value={formatBRL(totalReceived)} highlight />
            <SummaryCard label="A receber" value={formatBRL(metrics.pendingBalance)} />
            <SummaryCard label="Próximo pagamento" value={formatBRLShort(metrics.pendingBalance)} />
          </>
        ) : (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)
        )}
      </div>

      {/* Transações */}
      <div className="mt-6 rounded-card border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="text-lg">Transações</h2>
          <div className="w-44">
            <Select
              options={[
                { value: 'all', label: 'Todos os tipos' },
                { value: 'PAYMENT', label: 'Recebimentos' },
                { value: 'PAYOUT', label: 'Saques' },
                { value: 'REFUND', label: 'Reembolsos' },
              ]}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <Skeleton className="m-4 h-40" />
        ) : (
          <>
            {/* Tabela desktop */}
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="border-b border-line text-left text-content-muted">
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
                        <p className="text-xs text-content-muted">{formatShortDate(t.createdAt)} · {statusLabel[t.status]}</p>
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
          <dl className="space-y-3 text-sm">
            <DetailRow label="Descrição" value={detail.description} />
            <DetailRow label="Tipo" value={typeMeta[detail.type].label} />
            <DetailRow label="Data" value={formatShortDate(detail.createdAt)} />
            <DetailRow label="Status" value={statusLabel[detail.status]} />
            <div className="my-2 border-t border-line" />
            <DetailRow label="Valor bruto" value={formatBRL(detail.amount)} />
            <DetailRow
              label="Comissão da plataforma"
              value={detail.platformFee ? `– ${formatBRL(detail.platformFee)}` : '—'}
            />
            <DetailRow
              label="Taxa Mercado Pago"
              value={detail.mpFee ? `– ${formatBRL(detail.mpFee)}` : '—'}
            />
            <DetailRow
              label="Valor líquido"
              value={formatBRL(detail.netAmount)}
              strong
              tone={detail.netAmount < 0 ? 'text-error' : undefined}
            />
          </dl>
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
    <div className={`rounded-card border p-4 ${highlight ? 'border-primary bg-primary text-white' : 'border-line bg-white'}`}>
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
