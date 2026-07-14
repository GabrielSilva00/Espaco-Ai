import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import type { SiteContact } from '@/types'
import { Button, Input, Skeleton } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { maskPhone } from '@/utils/format'

export default function ContactSettings() {
  const { data, loading } = useAsync(() => api.settings.getSiteContact(), [])
  const [form, setForm] = useState<SiteContact>({ email: '', phone: '', whatsapp: '' })
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.settings.saveSiteContact(form)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Skeleton className="h-80" />

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl">Contato do site</h1>
      <p className="text-content-muted">
        Estes dados aparecem no rodapé do site, nos canais de atendimento e nas páginas de{' '}
        <strong>Política de Privacidade</strong> e <strong>Termos de Serviço</strong> (o e-mail é
        usado também como contato do Encarregado de Dados/DPO).
      </p>

      <form onSubmit={save} className="mt-6 space-y-4 rounded-card border border-line bg-white p-5">
        <Input
          label="E-mail de contato"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <Input
          label="Telefone"
          placeholder="(00) 0000-0000"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })}
        />
        <Input
          label="WhatsApp"
          placeholder="(00) 00000-0000"
          value={form.whatsapp}
          onChange={(e) => setForm({ ...form, whatsapp: maskPhone(e.target.value) })}
        />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" /> Salvar contato
          </Button>
          {saved && <span className="text-sm text-success">Contato atualizado!</span>}
        </div>
      </form>
    </div>
  )
}
