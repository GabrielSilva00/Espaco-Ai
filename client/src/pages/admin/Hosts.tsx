import { CheckCircle2, XCircle } from 'lucide-react'
import { Badge, Skeleton, ErrorState } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatShortDate } from '@/utils/format'

export default function AdminHosts() {
  const { data, loading, error: loadError, reload } = useAsync(() => api.admin.hosts(), [])

  if (loading) return <Skeleton className="h-96" />

  if (loadError) return <ErrorState onRetry={reload} />

  const hosts = data ?? []
  const connectedCount = hosts.filter((h) => h.mpConnected).length

  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-3xl">Anfitriões</h1>
      <p className="mt-2 text-content-muted">
        Todos os anfitriões e o status da conexão com o Mercado Pago (necessária para receberem
        pagamentos pela plataforma).
      </p>

      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span className="rounded-input border border-line bg-white px-3 py-1.5">
          Total: <strong>{hosts.length}</strong>
        </span>
        <span className="rounded-input border border-line bg-white px-3 py-1.5">
          Com Mercado Pago: <strong className="text-success">{connectedCount}</strong>
        </span>
        <span className="rounded-input border border-line bg-white px-3 py-1.5">
          Sem conexão: <strong className="text-error">{hosts.length - connectedCount}</strong>
        </span>
      </div>

      {hosts.length === 0 ? (
        <p className="mt-6 rounded-card border border-line bg-white p-6 text-content-muted">
          Nenhum anfitrião cadastrado ainda.
        </p>
      ) : (
        <div className="mt-6 overflow-hidden rounded-card border border-line bg-white">
          {/* Tabela (desktop) */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="border-b border-line text-left text-content-muted">
                <Th>Anfitrião</Th>
                <Th>E-mail</Th>
                <Th className="text-center">Espaços</Th>
                <Th>Mercado Pago</Th>
                <Th>Conectado em</Th>
                <Th>collector_id</Th>
              </tr>
            </thead>
            <tbody>
              {hosts.map((h) => (
                <tr key={h.userId} className="border-b border-line last:border-0">
                  <Td className="font-medium">{h.name}</Td>
                  <Td className="text-content-muted">{h.email}</Td>
                  <Td className="text-center">{h.spaceCount}</Td>
                  <Td>
                    {h.mpConnected ? (
                      <Badge tone="success"><CheckCircle2 className="h-3.5 w-3.5" /> Conectado</Badge>
                    ) : (
                      <Badge tone="neutral"><XCircle className="h-3.5 w-3.5" /> Não conectado</Badge>
                    )}
                  </Td>
                  <Td className="text-content-muted">
                    {h.mpConnectedAt ? formatShortDate(h.mpConnectedAt) : '—'}
                  </Td>
                  <Td className="font-mono text-xs text-content-muted">{h.mpCollectorId ?? '—'}</Td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Cards (mobile) */}
          <ul className="divide-y divide-line md:hidden">
            {hosts.map((h) => (
              <li key={h.userId} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{h.name}</p>
                    <p className="truncate text-sm text-content-muted">{h.email}</p>
                  </div>
                  {h.mpConnected ? (
                    <Badge tone="success"><CheckCircle2 className="h-3.5 w-3.5" /> MP</Badge>
                  ) : (
                    <Badge tone="neutral"><XCircle className="h-3.5 w-3.5" /> MP</Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-content-muted">
                  {h.spaceCount} espaço(s){h.mpConnectedAt ? ` · conectado em ${formatShortDate(h.mpConnectedAt)}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 font-medium ${className}`}>{children}</th>
}
function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 ${className}`}>{children}</td>
}
