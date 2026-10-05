import { useState } from 'react'
import { Mail, Phone, ShieldCheck } from 'lucide-react'
import type { HostProfile } from '@/types'
import { Badge, Button, Input } from '@/components/ui'
import { api } from '@/services'
import { isHostVerified, pendingVerificationItems } from '@/utils/hostVerification'

export function VerificationSection({ profile, hostId }: { profile: HostProfile | null | undefined; hostId: string }) {
  const [emailSent, setEmailSent] = useState(false)
  const [phoneSent, setPhoneSent] = useState(false)
  const [emailCode, setEmailCode] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [verifyingEmail, setVerifyingEmail] = useState(false)
  const [verifyingPhone, setVerifyingPhone] = useState(false)
  const [emailMsg, setEmailMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [phoneMsg, setPhoneMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const emailVerified = profile?.emailVerified ?? false
  const phoneVerified = profile?.phoneVerified ?? false
  const verified = profile ? isHostVerified(profile) : false
  const pending = profile ? pendingVerificationItems(profile) : ['E-mail', 'Telefone']

  const sendEmailCode = async () => {
    setVerifyingEmail(true)
    setEmailMsg(null)
    try {
      // Simula envio de código por e-mail
      await new Promise((r) => setTimeout(r, 1000))
      setEmailSent(true)
      setEmailMsg({ tone: 'success', text: 'Código enviado para o seu e-mail.' })
    } catch {
      setEmailMsg({ tone: 'error', text: 'Não foi possível enviar o código.' })
    } finally {
      setVerifyingEmail(false)
    }
  }

  const confirmEmail = async () => {
    setVerifyingEmail(true)
    setEmailMsg(null)
    try {
      // Simula verificação — em produção validaria o código no backend
      await api.host.updateProfile(hostId, { emailVerified: true })
      setEmailMsg({ tone: 'success', text: 'E-mail verificado com sucesso!' })
    } catch {
      setEmailMsg({ tone: 'error', text: 'Código inválido. Tente novamente.' })
    } finally {
      setVerifyingEmail(false)
    }
  }

  const sendPhoneCode = async () => {
    setVerifyingPhone(true)
    setPhoneMsg(null)
    try {
      await new Promise((r) => setTimeout(r, 1000))
      setPhoneSent(true)
      setPhoneMsg({ tone: 'success', text: 'Código enviado por SMS.' })
    } catch {
      setPhoneMsg({ tone: 'error', text: 'Não foi possível enviar o código.' })
    } finally {
      setVerifyingPhone(false)
    }
  }

  const confirmPhone = async () => {
    setVerifyingPhone(true)
    setPhoneMsg(null)
    try {
      await api.host.updateProfile(hostId, { phoneVerified: true })
      setPhoneMsg({ tone: 'success', text: 'Telefone verificado com sucesso!' })
    } catch {
      setPhoneMsg({ tone: 'error', text: 'Código inválido. Tente novamente.' })
    } finally {
      setVerifyingPhone(false)
    }
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Status geral */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className={`h-8 w-8 ${verified ? 'text-success' : 'text-content-muted'}`} />
          <div>
            <h2 className="text-lg">
              {verified ? 'Perfil verificado' : 'Verificação pendente'}
            </h2>
            <p className="text-sm text-content-muted">
              {verified
                ? 'Seu perfil está verificado! Isso aumenta a confiança dos clientes.'
                : `Verifique seu ${pending.join(' e ').toLowerCase()} para exibir o selo de "Anfitrião Verificado" no seu perfil e espaços.`
              }
            </p>
          </div>
        </div>

        {/* Barra de progresso */}
        <div className="mt-4 flex gap-2">
          <div className={`h-1.5 flex-1 rounded-full ${emailVerified ? 'bg-success' : 'bg-line'}`} />
          <div className={`h-1.5 flex-1 rounded-full ${phoneVerified ? 'bg-success' : 'bg-line'}`} />
        </div>
        <p className="mt-1 text-xs text-content-muted">
          {[emailVerified, phoneVerified].filter(Boolean).length} de 2 verificações concluídas
        </p>
      </section>

      {/* Verificação de e-mail */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <Mail className={`h-5 w-5 ${emailVerified ? 'text-success' : 'text-accent'}`} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-medium">E-mail</h3>
              {emailVerified ? (
                <Badge tone="success">Verificado</Badge>
              ) : (
                <Badge tone="neutral">Pendente</Badge>
              )}
            </div>
            <p className="text-sm text-content-muted">
              {emailVerified
                ? 'Seu e-mail foi confirmado.'
                : 'Enviaremos um código de 6 dígitos para o e-mail do seu cadastro.'
              }
            </p>
          </div>
        </div>

        {!emailVerified && (
          <div className="mt-4">
            {!emailSent ? (
              <Button size="sm" loading={verifyingEmail} onClick={() => void sendEmailCode()}>
                Enviar código por e-mail
              </Button>
            ) : (
              <div className="flex items-end gap-2">
                <Input
                  label="Código de verificação"
                  placeholder="000000"
                  maxLength={6}
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                />
                <Button size="sm" loading={verifyingEmail} onClick={() => void confirmEmail()} disabled={emailCode.length < 6}>
                  Confirmar
                </Button>
              </div>
            )}
            {emailMsg && (
              <p className={`mt-2 text-sm ${emailMsg.tone === 'success' ? 'text-success' : 'text-error'}`}>
                {emailMsg.text}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Verificação de telefone */}
      <section className="rounded-card border border-line bg-white p-5">
        <div className="flex items-center gap-3">
          <Phone className={`h-5 w-5 ${phoneVerified ? 'text-success' : 'text-accent'}`} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-medium">Telefone</h3>
              {phoneVerified ? (
                <Badge tone="success">Verificado</Badge>
              ) : (
                <Badge tone="neutral">Pendente</Badge>
              )}
            </div>
            <p className="text-sm text-content-muted">
              {phoneVerified
                ? 'Seu telefone foi confirmado.'
                : 'Enviaremos um código de 6 dígitos por SMS para o telefone do seu cadastro.'
              }
            </p>
          </div>
        </div>

        {!phoneVerified && (
          <div className="mt-4">
            {!phoneSent ? (
              <Button size="sm" loading={verifyingPhone} onClick={() => void sendPhoneCode()}>
                Enviar código por SMS
              </Button>
            ) : (
              <div className="flex items-end gap-2">
                <Input
                  label="Código de verificação"
                  placeholder="000000"
                  maxLength={6}
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, ''))}
                />
                <Button size="sm" loading={verifyingPhone} onClick={() => void confirmPhone()} disabled={phoneCode.length < 6}>
                  Confirmar
                </Button>
              </div>
            )}
            {phoneMsg && (
              <p className={`mt-2 text-sm ${phoneMsg.tone === 'success' ? 'text-success' : 'text-error'}`}>
                {phoneMsg.text}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
