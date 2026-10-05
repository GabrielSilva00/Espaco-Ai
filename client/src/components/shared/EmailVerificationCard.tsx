import { useState } from 'react'
import { MailCheck } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'

interface EmailVerificationCardProps {
  /** Chamado após o e-mail ser confirmado com sucesso. */
  onVerified?: () => void
  /** Texto de contexto (ex.: por que a confirmação é necessária agora). */
  reason?: string
}

/**
 * Confirmação de e-mail por código de 6 dígitos. Envia o código para o e-mail do
 * usuário logado e confirma ao digitar. Reutilizável (perfil, checkout).
 */
export function EmailVerificationCard({ onVerified, reason }: EmailVerificationCardProps) {
  const { user, sendEmailCode, confirmEmailCode } = useAuth()
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const send = async () => {
    setSending(true)
    setMsg(null)
    try {
      await sendEmailCode()
      setSent(true)
      setMsg({ tone: 'success', text: `Código enviado para ${user?.email ?? 'seu e-mail'}.` })
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof Error ? e.message : 'Não foi possível enviar o código.' })
    } finally {
      setSending(false)
    }
  }

  const confirm = async () => {
    setConfirming(true)
    setMsg(null)
    try {
      await confirmEmailCode(code)
      setMsg({ tone: 'success', text: 'E-mail confirmado com sucesso!' })
      onVerified?.()
    } catch (e) {
      setMsg({ tone: 'error', text: e instanceof Error ? e.message : 'Código inválido.' })
    } finally {
      setConfirming(false)
    }
  }

  return (
    <section className="rounded-card border border-line bg-white p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
          <MailCheck className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-medium">Confirme seu e-mail</h3>
          <p className="text-sm text-content-muted">
            {reason ?? 'Enviaremos um código de 6 dígitos para o e-mail do seu cadastro.'}
          </p>
        </div>
      </div>

      <div className="mt-4">
        {!sent ? (
          <Button size="sm" loading={sending} onClick={() => void send()}>
            Enviar código por e-mail
          </Button>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <Input
              label="Código de verificação"
              placeholder="000000"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <Button size="sm" loading={confirming} disabled={code.length < 6} onClick={() => void confirm()}>
              Confirmar
            </Button>
            <Button variant="ghost" size="sm" loading={sending} onClick={() => void send()}>
              Reenviar
            </Button>
          </div>
        )}
        {msg && (
          <p className={`mt-2 text-sm ${msg.tone === 'success' ? 'text-success' : 'text-error'}`}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  )
}
