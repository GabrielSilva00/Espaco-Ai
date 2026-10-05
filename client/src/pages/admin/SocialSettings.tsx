import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import type { SocialLinks } from '@/types'
import { Button, Checkbox, Input, Skeleton, ErrorState, toast } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { DEFAULT_SOCIAL_LINKS, SOCIAL_NETWORKS } from '@/utils/social'

export default function SocialSettings() {
  const { data, loading, error: loadError, reload } = useAsync(() => api.settings.getSocialLinks(), [])
  const [form, setForm] = useState<SocialLinks>(DEFAULT_SOCIAL_LINKS)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.settings.saveSocialLinks(form)
      toast.success('Redes atualizadas')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Skeleton className="h-96" />

  if (loadError) return <ErrorState onRetry={reload} />

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold sm:text-3xl">Redes sociais</h1>
      <p className="mt-2 text-content-muted">
        Escolha quais redes aparecem no rodapé do site e informe o link de cada uma. Redes
        desmarcadas (ou sem link) ficam ocultas.
      </p>

      <form onSubmit={save} className="mt-6 space-y-4">
        {SOCIAL_NETWORKS.map(({ key, label, placeholder }) => (
          <div key={key} className="rounded-card border border-line bg-white p-4">
            <Checkbox
              label={<span className="font-medium">{label}</span>}
              checked={form[key].enabled}
              onChange={(e) => setForm({ ...form, [key]: { ...form[key], enabled: e.target.checked } })}
            />
            <div className="mt-3">
              <Input
                aria-label={`Link do ${label}`}
                placeholder={placeholder}
                value={form[key].url}
                onChange={(e) => setForm({ ...form, [key]: { ...form[key], url: e.target.value } })}
                disabled={!form[key].enabled}
              />
            </div>
          </div>
        ))}

        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" /> Salvar redes sociais
          </Button>
        </div>
      </form>
    </div>
  )
}
