import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { api } from '@/services'

export function SecuritySection() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (next.length < 8) {
      setMsg({ tone: 'error', text: 'A nova senha deve ter ao menos 8 caracteres.' })
      return
    }
    if (next !== confirm) {
      setMsg({ tone: 'error', text: 'A confirmação não corresponde à nova senha.' })
      return
    }
    setSaving(true)
    try {
      await api.auth.changePassword(current, next)
      setMsg({ tone: 'success', text: 'Senha alterada com sucesso!' })
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível alterar a senha.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mt-6" onSubmit={submit}>
      <section className="rounded-card border border-line bg-white p-5">
        <h2 className="flex items-center gap-2 text-lg">
          <Lock className="h-5 w-5 text-accent" /> Alterar senha
        </h2>
        <div className="mt-4 space-y-3">
          <Input label="Senha atual" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input label="Nova senha" type="password" value={next} onChange={(e) => setNext(e.target.value)} />
          <Input label="Confirmar nova senha" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {msg && (
          <p className={`mt-3 text-sm ${msg.tone === 'success' ? 'text-success' : 'text-error'}`}>{msg.text}</p>
        )}
        <Button type="submit" className="mt-4" loading={saving}>
          Alterar senha
        </Button>
      </section>
    </form>
  )
}
