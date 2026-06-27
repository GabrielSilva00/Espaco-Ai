import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import type { CancellationPolicy, ContractTemplate } from '@/types'
import { Button, Input, Select, Textarea, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { CANCELLATION_POLICY_LABELS } from '@/utils/constants'
import { formatBRL } from '@/utils/format'

const defaultTemplate = (hostId: string): ContractTemplate => ({
  id: `ctpl-${Date.now()}`,
  hostId,
  cancellationPolicy: 'MODERATE',
  depositAmount: 500,
  depositReleaseDays: 2,
  checkInTime: '14:00',
  checkOutTime: '02:00',
  toleranceMinutes: 30,
  damageClause: 'O LOCATÁRIO responde por quaisquer danos causados ao imóvel e equipamentos.',
  additionalClauses: '',
})

const policyOptions = (Object.keys(CANCELLATION_POLICY_LABELS) as CancellationPolicy[]).map((p) => ({
  value: p,
  label: CANCELLATION_POLICY_LABELS[p],
}))

export default function ContractConfig() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const { data, loading } = useAsync(() => api.contracts.getTemplate(hostId), [hostId])
  const [t, setT] = useState<ContractTemplate | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setT(data ?? defaultTemplate(hostId))
  }, [data, hostId])

  if (loading || !t) {
    return <Skeleton className="h-96" />
  }

  const update = (patch: Partial<ContractTemplate>) => setT({ ...t, ...patch })

  const save = async () => {
    setSaving(true)
    try {
      await api.contracts.saveTemplate(t)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <h1 className="text-2xl">Modelo de contrato</h1>
      <p className="text-content-muted">
        Personalize as cláusulas. Dados das partes, valores e datas são preenchidos automaticamente
        pela EspaçoAI a cada reserva.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Editor */}
        <div className="space-y-4">
          <Select
            label="Política de cancelamento"
            options={policyOptions}
            value={t.cancellationPolicy}
            onChange={(e) => update({ cancellationPolicy: e.target.value as CancellationPolicy })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Valor da caução" type="number" value={t.depositAmount} onChange={(e) => update({ depositAmount: Number(e.target.value) })} />
            <Input label="Liberação da caução (dias)" type="number" value={t.depositReleaseDays} onChange={(e) => update({ depositReleaseDays: Number(e.target.value) })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Entrada" type="time" value={t.checkInTime} onChange={(e) => update({ checkInTime: e.target.value })} />
            <Input label="Saída" type="time" value={t.checkOutTime} onChange={(e) => update({ checkOutTime: e.target.value })} />
            <Input label="Tolerância (min)" type="number" value={t.toleranceMinutes} onChange={(e) => update({ toleranceMinutes: Number(e.target.value) })} />
          </div>
          <Textarea label="Cláusula de responsabilidade por danos" rows={3} value={t.damageClause} onChange={(e) => update({ damageClause: e.target.value })} />
          <Textarea label="Cláusulas adicionais (livre)" rows={4} value={t.additionalClauses} onChange={(e) => update({ additionalClauses: e.target.value })} />
          <div className="flex items-center gap-3">
            <Button onClick={save} loading={saving}>
              <Save className="h-4 w-4" /> Salvar modelo
            </Button>
            {saved && <span className="text-sm text-success">Modelo salvo!</span>}
          </div>
        </div>

        {/* Preview ao vivo */}
        <div className="lg:sticky lg:top-8 lg:self-start">
          <p className="micro-label mb-2">Pré-visualização</p>
          <article className="space-y-4 rounded-card border border-line bg-white p-6 text-sm leading-relaxed">
            <h2 className="text-center font-display text-lg">Contrato de Locação de Espaço — EspaçoAI</h2>
            <PreviewClause n="5" title="Da Caução">
              Caução de <strong>{formatBRL(t.depositAmount)}</strong>, liberada em até{' '}
              {t.depositReleaseDays} dia(s) úteis após o evento.
            </PreviewClause>
            <PreviewClause n="3" title="Horários">
              Entrada às {t.checkInTime}, saída até {t.checkOutTime}. Tolerância de {t.toleranceMinutes} minutos.
            </PreviewClause>
            <PreviewClause n="6" title="Responsabilidade por Danos">
              {t.damageClause}
            </PreviewClause>
            <PreviewClause n="7" title="Política de Cancelamento">
              {CANCELLATION_POLICY_LABELS[t.cancellationPolicy]}.
            </PreviewClause>
            {t.additionalClauses && (
              <PreviewClause n="8" title="Cláusulas Adicionais">
                <span className="whitespace-pre-line">{t.additionalClauses}</span>
              </PreviewClause>
            )}
          </article>
        </div>
      </div>
    </div>
  )
}

function PreviewClause({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-semibold text-content">Cláusula {n} — {title}</p>
      <p className="text-content-muted">{children}</p>
    </div>
  )
}
