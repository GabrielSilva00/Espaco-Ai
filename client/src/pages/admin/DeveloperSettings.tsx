import { useEffect, useState } from 'react'
import { Code2, Save } from 'lucide-react'
import type { FeatureFlags } from '@/types'
import { Button, Checkbox, Input, Skeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'

export default function DeveloperSettings() {
  const { data, loading } = useAsync(() => api.settings.getFeatureFlags(), [])
  const [form, setForm] = useState<FeatureFlags>({
    googleLoginEnabled: true,
    appleLoginEnabled: false,
    developedBy: '',
  })
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await api.settings.saveFeatureFlags(form)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar as configurações.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Skeleton className="h-80" />

  return (
    <div className="max-w-xl">
      <h1 className="flex items-center gap-2 text-2xl">
        <Code2 className="h-6 w-6 text-accent" /> Desenvolvedor
      </h1>
      <p className="text-content-muted">
        Configurações avançadas de acesso master. Controle o que fica visível no site sem precisar
        alterar o código.
      </p>

      <form onSubmit={save} className="mt-6 space-y-6">
        {/* Métodos de login social */}
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg">Login social</h2>
          <p className="mb-4 text-sm text-content-muted">
            Ligue ou desligue os botões de acesso rápido nas telas de Entrar e Cadastrar. Só habilite
            um provedor depois de configurá-lo no Supabase e no console do provedor.
          </p>
          <div className="space-y-3">
            <div>
              <Checkbox
                label="Exibir login/cadastro com Google"
                checked={form.googleLoginEnabled}
                onChange={(e) => setForm({ ...form, googleLoginEnabled: e.target.checked })}
              />
              <p className="ml-7 mt-1 text-xs text-content-muted">
                Requer o provedor Google ativo no Supabase Auth.
              </p>
            </div>
            <div>
              <Checkbox
                label="Exibir login/cadastro com Apple"
                checked={form.appleLoginEnabled}
                onChange={(e) => setForm({ ...form, appleLoginEnabled: e.target.checked })}
              />
              <p className="ml-7 mt-1 text-xs text-content-muted">
                Requer o provedor Apple ativo no Supabase Auth.
              </p>
            </div>
          </div>
        </section>

        {/* Rodapé */}
        <section className="rounded-card border border-line bg-white p-5">
          <h2 className="text-lg">Rodapé</h2>
          <p className="mb-4 text-sm text-content-muted">
            Exibe um crédito "Desenvolvido por" no rodapé do site. Deixe em branco para ocultar.
          </p>
          <Input
            label="Desenvolvido por"
            placeholder="Ex.: Seu Nome / Sua Agência"
            value={form.developedBy}
            onChange={(e) => setForm({ ...form, developedBy: e.target.value })}
          />
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" /> Salvar configurações
          </Button>
          {saved && <span className="text-sm text-success">Configurações salvas!</span>}
          {error && <span className="text-sm text-error">{error}</span>}
        </div>
      </form>
    </div>
  )
}
