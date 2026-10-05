import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, FileText, Plus, Save, Star, Upload } from 'lucide-react'
import type { CancellationPolicy, ContractTemplate } from '@/types'
import { Button, Input, Select, Textarea, Skeleton, ErrorState, toast } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { CANCELLATION_POLICY_LABELS } from '@/utils/constants'
import { formatBRL } from '@/utils/format'

const newTemplate = (hostId: string): ContractTemplate => ({
  // uuid: a coluna id no Postgres é do tipo uuid — id "ctpl-<timestamp>" era
  // rejeitado pelo banco e o salvamento falhava silenciosamente.
  id: crypto.randomUUID(),
  hostId,
  name: 'Novo modelo',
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
  const { data, loading, reload, error: loadError } = useAsync(() => api.contracts.listTemplates(hostId), [hostId])
  const [editing, setEditing] = useState<ContractTemplate | null>(null)
  const [importing, setImporting] = useState(false)
  const [settingDefault, setSettingDefault] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const makeDefault = async (templateId: string) => {
    setSettingDefault(templateId)
    try {
      await api.contracts.setDefaultTemplate(hostId, templateId)
      reload()
    } finally {
      setSettingDefault(null)
    }
  }

  const handleImport = async (fileName: string) => {
    setImporting(true)
    try {
      const created = await api.contracts.importTemplate(hostId, fileName)
      reload()
      setEditing(created) // abre direto para edição
    } finally {
      setImporting(false)
    }
  }

  if (editing) {
    return (
      <TemplateEditor
        template={editing}
        onBack={() => {
          setEditing(null)
          reload()
        }}
      />
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Modelos de contrato</h1>
          <p className="mt-2 text-content-muted">
            Cadastre e edite os modelos usados nas suas reservas. Dados das partes, valores e datas
            são preenchidos automaticamente a cada contrato.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleImport(file.name)
              e.target.value = ''
            }}
          />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()} loading={importing}>
            <Upload className="h-4 w-4" /> Importar contrato
          </Button>
          <Button onClick={() => setEditing(newTemplate(hostId))}>
            <Plus className="h-4 w-4" /> Novo modelo
          </Button>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-white">
        {loadError ? (
          <ErrorState onRetry={reload} />
        ) : loading ? (
          <Skeleton className="m-4 h-40" />
        ) : !data?.length ? (
          <p className="p-6 text-content-muted">
            Nenhum modelo cadastrado. Crie um novo ou importe um contrato existente.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((tpl) => (
              <li key={tpl.id} className="flex items-center gap-4 p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-alt text-content-muted">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{tpl.name}</p>
                    {tpl.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded-badge bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        <Star className="h-3 w-3 fill-primary" /> Padrão
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-content-muted">
                    {CANCELLATION_POLICY_LABELS[tpl.cancellationPolicy].split(' — ')[0]}
                    {tpl.bodyMarkdown ? ' · Importado' : ''}
                  </p>
                </div>
                {!tpl.isDefault && (
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={settingDefault === tpl.id}
                    onClick={() => void makeDefault(tpl.id)}
                  >
                    Tornar padrão
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => setEditing(tpl)}>
                  Editar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link to="/anfitriao/contratos" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline">
        <ChevronLeft className="h-4 w-4" /> Voltar aos contratos
      </Link>
    </div>
  )
}

function TemplateEditor({ template, onBack }: { template: ContractTemplate; onBack: () => void }) {
  const [t, setT] = useState<ContractTemplate>(template)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const update = (patch: Partial<ContractTemplate>) => setT({ ...t, ...patch })

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      await api.contracts.saveTemplate(t)
      toast.success('Modelo salvo')
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Não foi possível salvar o modelo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <button onClick={onBack} className="inline-flex items-center gap-1 text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline">
        <ChevronLeft className="h-4 w-4" /> Voltar aos modelos
      </button>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Editar modelo</h1>
      <p className="mt-2 text-content-muted">
        Personalize as cláusulas. Dados das partes, valores e datas são preenchidos automaticamente
        pela GFespaço a cada reserva.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Editor */}
        <div className="space-y-4">
          <Input label="Nome do modelo" value={t.name} onChange={(e) => update({ name: e.target.value })} />
          <Select
            label="Política de cancelamento"
            options={policyOptions}
            value={t.cancellationPolicy}
            onChange={(e) => update({ cancellationPolicy: e.target.value as CancellationPolicy })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          {t.bodyMarkdown !== undefined && (
            <Textarea
              label="Conteúdo do modelo importado"
              rows={6}
              value={t.bodyMarkdown}
              onChange={(e) => update({ bodyMarkdown: e.target.value })}
            />
          )}
          <div className="flex items-center gap-3">
            <Button onClick={save} loading={saving}>
              <Save className="h-4 w-4" /> Salvar modelo
            </Button>
          </div>
          {saveError && (
            <p role="alert" className="rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">{saveError}</p>
          )}
        </div>

        {/* Preview ao vivo */}
        <div className="lg:sticky lg:top-8 lg:self-start">
          <p className="micro-label mb-2">Pré-visualização</p>
          <article className="space-y-4 rounded-card border border-line bg-white p-6 text-sm leading-relaxed">
            <h2 className="text-center font-display text-lg">Contrato de Locação de Espaço — GFespaço</h2>

            {/* Blocos preenchidos automaticamente na reserva */}
            <div className="rounded-input bg-surface-alt/60 p-3 text-xs text-content-muted">
              <p className="mb-1 font-semibold uppercase tracking-wide">Preenchido automaticamente na reserva</p>
              <p>Cláusula 1 — Das Partes · Cláusula 2 — Do Objeto · Cláusula 4 — Do Valor e Pagamento</p>
              <p className="mt-1">Nome, CPF/CNPJ, endereço do espaço, data, período e valores vêm da reserva.</p>
            </div>

            <PreviewClause n="3" title="Horários">
              Entrada às {t.checkInTime}, saída até {t.checkOutTime}. Tolerância de {t.toleranceMinutes} minutos.
              <span className="mt-1 block text-xs italic">
                No contrato final, a entrada e a saída seguem os horários do período/dia reservado
                (definidos na Precificação do espaço); estes valores são usados apenas quando o
                período não tem horário próprio.
              </span>
            </PreviewClause>
            <PreviewClause n="5" title="Da Caução">
              Caução de <strong>{formatBRL(t.depositAmount)}</strong>, liberada em até{' '}
              {t.depositReleaseDays} dia(s) úteis após o evento.
            </PreviewClause>
            <PreviewClause n="6" title="Responsabilidade por Danos">
              {t.damageClause || '—'}
            </PreviewClause>
            <PreviewClause n="7" title="Política de Cancelamento">
              {CANCELLATION_POLICY_LABELS[t.cancellationPolicy]}.
            </PreviewClause>
            {t.additionalClauses && (
              <PreviewClause n="8" title="Cláusulas Adicionais">
                <span className="whitespace-pre-line">{t.additionalClauses}</span>
              </PreviewClause>
            )}
            {t.bodyMarkdown && (
              <PreviewClause n="9" title="Modelo Importado">
                <span className="whitespace-pre-line">{t.bodyMarkdown}</span>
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
