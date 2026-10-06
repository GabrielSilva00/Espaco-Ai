import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, FileText, Plus, Save, Star } from 'lucide-react'
import type { CancellationPolicy, ContractTemplate } from '@/types'
import { Button, Input, Select, Textarea, Skeleton, ErrorState, toast } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { CANCELLATION_POLICY_LABELS } from '@/utils/constants'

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
  const [settingDefault, setSettingDefault] = useState<string | null>(null)

  const makeDefault = async (templateId: string) => {
    setSettingDefault(templateId)
    try {
      await api.contracts.setDefaultTemplate(hostId, templateId)
      reload()
    } finally {
      setSettingDefault(null)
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
        <Button onClick={() => setEditing(newTemplate(hostId))}>
          <Plus className="h-4 w-4" /> Novo modelo
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-white">
        {loadError ? (
          <ErrorState onRetry={reload} />
        ) : loading ? (
          <Skeleton className="m-4 h-40" />
        ) : !data?.length ? (
          <p className="p-6 text-content-muted">
            Nenhum modelo cadastrado. Crie um novo para personalizar as cláusulas.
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
                    {CANCELLATION_POLICY_LABELS[tpl.cancellationPolicy].split(': ')[0]}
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
          {/* Valor da caução e horários vêm do espaço/período reservado; aqui só as regras gerais */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Liberação da caução (dias)"
              type="number"
              min={0}
              value={t.depositReleaseDays}
              onChange={(e) => update({ depositReleaseDays: Number(e.target.value) })}
            />
            <Input
              label="Tolerância de horário (min)"
              type="number"
              min={0}
              value={t.toleranceMinutes}
              onChange={(e) => update({ toleranceMinutes: Number(e.target.value) })}
            />
          </div>
          <Textarea label="Cláusula de responsabilidade por danos" rows={3} value={t.damageClause} onChange={(e) => update({ damageClause: e.target.value })} />
          <Textarea label="Cláusulas adicionais (livre)" rows={4} value={t.additionalClauses} onChange={(e) => update({ additionalClauses: e.target.value })} />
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
            <h2 className="text-center font-display text-lg">Contrato de Locação de Espaço | GFespaço</h2>

            {/* Blocos preenchidos automaticamente na reserva */}
            <div className="rounded-input bg-surface-alt/60 p-3 text-xs text-content-muted">
              <p className="mb-1 font-semibold uppercase tracking-wide">Preenchido automaticamente na reserva</p>
              <p>Partes, objeto, data e horários, valores e serviços adicionais, caução e regras do espaço.</p>
              <p className="mt-1">Nome, CPF/CNPJ, endereço, período, valores e regras vêm da reserva e do cadastro do espaço.</p>
            </div>

            <PreviewClause title="Da Data e do Período">
              Entrada e saída conforme o período contratado pelo cliente (horários da Precificação
              do espaço). Tolerância de {t.toleranceMinutes} minutos.
            </PreviewClause>
            <PreviewClause title="Da Caução">
              Caução no valor definido no cadastro do espaço, liberada em até{' '}
              {t.depositReleaseDays} dia(s) úteis após o evento.
            </PreviewClause>
            <PreviewClause title="Responsabilidade por Danos">
              {t.damageClause || '—'}
            </PreviewClause>
            <PreviewClause title="Política de Cancelamento">
              {CANCELLATION_POLICY_LABELS[t.cancellationPolicy]}.
            </PreviewClause>
            {t.additionalClauses && (
              <PreviewClause title="Cláusulas Adicionais">
                <span className="whitespace-pre-line">{t.additionalClauses}</span>
              </PreviewClause>
            )}
          </article>
        </div>
      </div>
    </div>
  )
}

/** Cláusula editável na prévia; o número final depende das cláusulas opcionais do espaço. */
function PreviewClause({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-semibold text-content">{title}</p>
      <p className="text-content-muted">{children}</p>
    </div>
  )
}
