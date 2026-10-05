import { useEffect, useState } from 'react'
import { Save, Send } from 'lucide-react'
import type { EmailSettingsInput } from '@/services'
import { Button, Checkbox, Input, Skeleton, ErrorState, toast } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'

type FormState = Omit<EmailSettingsInput, 'password'> & { password: string }

const EMPTY: FormState = {
  enabled: false,
  smtpHost: 'smtp.gmail.com',
  smtpPort: 587,
  smtpUser: '',
  fromName: 'GFespaço',
  fromEmail: '',
  password: '',
}

export default function EmailSettings() {
  const { data, loading, error: loadError, reload } = useAsync(() => api.settings.getEmailSettings(), [])
  const [form, setForm] = useState<FormState>(EMPTY)
  const [hasPassword, setHasPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (data) {
      setForm({
        enabled: data.enabled,
        smtpHost: data.smtpHost,
        smtpPort: data.smtpPort,
        smtpUser: data.smtpUser,
        fromName: data.fromName,
        fromEmail: data.fromEmail,
        password: '',
      })
      setHasPassword(data.hasPassword)
    }
  }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setTestMsg(null)
    try {
      const result = await api.settings.saveEmailSettings(form)
      setHasPassword(result.hasPassword)
      setForm((f) => ({ ...f, password: '' })) // limpa o campo (a senha fica só no servidor)
      toast.success('Configuração salva')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const sendTest = async () => {
    setTesting(true)
    setTestMsg(null)
    try {
      const { to } = await api.settings.sendTestEmail()
      setTestMsg({ ok: true, text: `E-mail de teste enviado para ${to}. Verifique a caixa de entrada.` })
    } catch (err) {
      setTestMsg({ ok: false, text: err instanceof Error ? err.message : 'Falha ao enviar o teste.' })
    } finally {
      setTesting(false)
    }
  }

  if (loading) return <Skeleton className="h-96" />

  if (loadError) return <ErrorState onRetry={reload} />

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold sm:text-3xl">E-mail (SMTP)</h1>
      <p className="mt-2 text-content-muted">
        Servidor de envio dos e-mails transacionais (confirmação de reserva). Configure o SMTP do
        seu provedor, por exemplo, o <strong>Gmail</strong>. Quando desligado, o sistema usa o
        Resend (configurado por variáveis de ambiente).
      </p>

      <div className="mt-4 rounded-card border border-line bg-surface-alt p-4 text-sm text-content-muted">
        <strong className="text-content">Gmail:</strong> host <code>smtp.gmail.com</code>, porta{' '}
        <code>587</code>, usuário = seu e-mail, e a senha é uma <strong>Senha de app</strong> do
        Google (exige verificação em 2 etapas, Conta Google → Segurança → Senhas de app). O
        remetente deve ser o próprio Gmail. Limite ~500 e-mails/dia.
      </div>

      <form onSubmit={save} className="mt-8 space-y-5 rounded-card border border-line bg-white p-5 sm:p-6">
        <Checkbox
          label="Ativar envio por SMTP"
          checked={form.enabled}
          onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
        />

        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Input
            label="Servidor (host)"
            value={form.smtpHost}
            onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
          />
          <Input
            label="Porta"
            type="number"
            value={form.smtpPort}
            onChange={(e) => setForm({ ...form, smtpPort: Number(e.target.value) || 587 })}
          />
        </div>

        <Input
          label="Usuário (e-mail da conta)"
          type="email"
          placeholder="seuemail@gmail.com"
          value={form.smtpUser}
          onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
        />

        <Input
          label={hasPassword ? 'Senha de app (deixe em branco para manter a atual)' : 'Senha de app'}
          type="password"
          placeholder={hasPassword ? '•••••••• (já configurada)' : 'senha de app do Google'}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Nome do remetente"
            value={form.fromName}
            onChange={(e) => setForm({ ...form, fromName: e.target.value })}
          />
          <Input
            label="E-mail do remetente"
            type="email"
            placeholder="(padrão: o usuário acima)"
            value={form.fromEmail}
            onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" /> Salvar
          </Button>
          <Button type="button" variant="secondary" onClick={sendTest} loading={testing}>
            <Send className="h-4 w-4" /> Enviar teste
          </Button>
        </div>

        {testMsg && (
          <p className={`text-sm ${testMsg.ok ? 'text-success' : 'text-error'}`}>{testMsg.text}</p>
        )}
        <p className="text-xs text-content-muted">
          O teste usa a última configuração <strong>salva</strong> e envia para o seu próprio e-mail
          de admin.
        </p>
      </form>
    </div>
  )
}
