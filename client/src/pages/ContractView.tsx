import { useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Download, Printer, PenLine } from 'lucide-react'
import { ContractDocument } from '@/components/shared/ContractDocument'
import { Button, Checkbox, Skeleton } from '@/components/ui'
import { useContractById } from '@/hooks/useContractBundle'
import { api } from '@/services'
import { useAuth } from '@/hooks/useAuth'
import { exportElementToPdf } from '@/utils/pdf'

export default function ContractView() {
  const { id = '' } = useParams()
  const { user, isHost } = useAuth()
  const location = useLocation()
  const origin = (location.state as { from?: string; label?: string } | null) ?? null
  const { data, loading, reload } = useContractById(id)
  const [agreed, setAgreed] = useState(false)
  const [signing, setSigning] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const docRef = useRef<HTMLDivElement>(null)

  if (loading) {
    return (
      <div className="container-page max-w-3xl py-10">
        <Skeleton className="h-[600px] w-full" />
      </div>
    )
  }
  if (!data) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-semibold sm:text-3xl">Contrato não encontrado</h1>
        <Link to={origin?.from ?? '/perfil'} className="mt-4 inline-block text-accent underline underline-offset-4 hover:text-accent-hover">
          Voltar
        </Link>
      </div>
    )
  }

  const { contract } = data
  const isCancelled = contract.status === 'CANCELLED'
  const role: 'CLIENT' | 'HOST' = isHost && user?.id === data.space.hostId ? 'HOST' : 'CLIENT'
  // Volta para a origem informada (state); senão decide pelo papel do usuário.
  const backTo = origin?.from ?? (role === 'HOST' ? '/anfitriao/contratos' : '/minhas-reservas')
  const backLabel = origin?.label ?? (role === 'HOST' ? 'Contratos' : 'Minhas reservas')
  const alreadySigned =
    role === 'CLIENT' ? !!contract.signedByClientAt : !!contract.signedByHostAt

  const sign = async () => {
    setSigning(true)
    try {
      await api.contracts.sign(contract.id, role)
      reload()
    } finally {
      setSigning(false)
    }
  }

  const downloadPdf = async () => {
    if (!docRef.current) return
    setPdfBusy(true)
    try {
      await exportElementToPdf(docRef.current, `contrato-${contract.contractNumber}.pdf`)
    } catch {
      // Fallback: se a geração falhar, cai no diálogo de impressão do navegador.
      window.print()
    } finally {
      setPdfBusy(false)
    }
  }

  return (
    <div className="bg-surface-alt py-8">
      {/* Barra de ações (oculta na impressão) */}
      <div className="container-page mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={backTo} className="text-sm text-content-muted hover:text-content">
          ← {backLabel}
        </Link>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
          <Button variant="secondary" size="sm" loading={pdfBusy} onClick={downloadPdf}>
            <Download className="h-4 w-4" /> Baixar PDF
          </Button>
        </div>
      </div>

      <div className="container-page">
        <div ref={docRef} className="relative overflow-hidden rounded-card border border-line bg-white shadow-lift print:border-0 print:shadow-none">
          <ContractDocument
            contract={data.contract}
            booking={data.booking}
            space={data.space}
            template={data.template}
          />
          {/* Marca d'água de contrato cancelado — visível na tela e na impressão/PDF. */}
          {isCancelled && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <span className="-rotate-[30deg] select-none whitespace-nowrap font-display text-[18vw] font-bold uppercase leading-none tracking-widest text-error/10 sm:text-[10rem]">
                Cancelado
              </span>
            </div>
          )}
        </div>

        {/* Assinatura digital — indisponível em contrato cancelado */}
        {isCancelled && (
          <p className="mx-auto mt-6 max-w-3xl rounded-card border border-error/30 bg-error/5 px-4 py-3 text-center text-sm font-medium text-error print:hidden">
            Este contrato foi cancelado e não pode ser assinado.
          </p>
        )}
        {!isCancelled && !alreadySigned && (
          <div className="mx-auto mt-6 max-w-3xl rounded-card border border-line bg-white p-5 print:hidden">
            <h2 className="text-lg">Assinatura digital</h2>
            <Checkbox
              className="mt-3"
              label="Declaro que li e aceito integralmente os termos deste contrato."
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <Button className="mt-4" disabled={!agreed} loading={signing} onClick={sign}>
              <PenLine className="h-4 w-4" /> Assinar como {role === 'HOST' ? 'anfitrião' : 'locatário'}
            </Button>
          </div>
        )}
        {!isCancelled && alreadySigned && (
          <p className="mx-auto mt-6 max-w-3xl text-center text-sm text-success print:hidden">
            Você já assinou este contrato.
          </p>
        )}
      </div>
    </div>
  )
}
