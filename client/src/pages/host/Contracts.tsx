import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Settings2, Upload } from 'lucide-react'
import type { ContractStatus } from '@/types'
import { Button, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatShortDate } from '@/utils/format'

const statusMeta: Record<ContractStatus, { label: string; className: string }> = {
  SIGNED: { label: 'Assinado', className: 'bg-success/10 text-success' },
  PENDING_SIGNATURE: { label: 'Aguardando assinatura', className: 'bg-accent/15 text-accent-hover' },
  DRAFT: { label: 'Rascunho', className: 'bg-content/5 text-content-muted' },
}

export default function Contracts() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [imported, setImported] = useState<string | null>(null)

  const { data, loading } = useAsync(async () => {
    const contracts = await api.contracts.byHost(hostId)
    const bundles = await Promise.all(
      contracts.map(async (c) => {
        const booking = await api.bookings.getById(c.bookingId)
        const client = booking ? await api.users.getById(booking.clientId) : null
        return { contract: c, clientName: client?.name ?? 'Cliente' }
      }),
    )
    return bundles
  }, [hostId])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl">Contratos</h1>
          <p className="text-content-muted">Todos os contratos gerados para suas reservas.</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) setImported(file.name)
              e.target.value = ''
            }}
          />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" /> Importar contrato
          </Button>
          <Link to="/anfitriao/contrato-modelo">
            <Button variant="secondary">
              <Settings2 className="h-4 w-4" /> Configurar modelo
            </Button>
          </Link>
        </div>
      </div>

      {imported && (
        <p className="mt-4 flex items-center gap-2 rounded-input bg-success/10 px-3 py-2 text-sm text-success">
          <FileText className="h-4 w-4" /> Contrato "{imported}" importado com sucesso.
        </p>
      )}

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-white">
        {loading ? (
          <Skeleton className="m-4 h-40" />
        ) : !data?.length ? (
          <p className="p-6 text-content-muted">Nenhum contrato gerado ainda.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map(({ contract, clientName }) => {
              const meta = statusMeta[contract.status]
              return (
                <li key={contract.id} className="flex items-center gap-4 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-alt text-content-muted">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{contract.contractNumber}</p>
                    <p className="text-sm text-content-muted">
                      {clientName} · {formatShortDate(contract.createdAt)}
                    </p>
                  </div>
                  <span className={`hidden rounded-badge px-2 py-0.5 text-xs font-medium sm:inline ${meta.className}`}>
                    {meta.label}
                  </span>
                  <Link to={`/contrato/${contract.id}`}>
                    <Button variant="secondary" size="sm">Abrir</Button>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
