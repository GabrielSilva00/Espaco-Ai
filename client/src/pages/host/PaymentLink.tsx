import { useState } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  Link as LinkIcon,
  QrCode,
  Shield,
  Sparkles,
} from 'lucide-react'
import { Button, Input, Select, Textarea } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { EVENT_TYPE_LABELS, PERIOD_LABELS, PLATFORM_FEE_RATE } from '@/utils/constants'
import { formatBRL } from '@/utils/format'
import type { EventType, SpacePeriod } from '@/types'

const eventTypeOptions = (Object.entries(EVENT_TYPE_LABELS) as [EventType, string][]).map(
  ([value, label]) => ({ value, label }),
)
const periodOptions = (Object.entries(PERIOD_LABELS) as [SpacePeriod, string][]).map(
  ([value, label]) => ({ value, label }),
)

export default function PaymentLink() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const { data: spaces } = useAsync(() => api.spaces.byHost(hostId), [hostId])

  const spaceOptions = (spaces ?? []).map((s) => ({ value: s.id, label: s.name }))

  const [selectedSpaceId, setSelectedSpaceId] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [eventType, setEventType] = useState('')
  const [period, setPeriod] = useState('')
  const [date, setDate] = useState('')
  const [guests, setGuests] = useState('')
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [generated, setGenerated] = useState(false)
  const [copied, setCopied] = useState(false)

  const numericValue = Number(value.replace(/\D/g, '')) / 100
  const platformFee = Math.round(numericValue * PLATFORM_FEE_RATE * 100) / 100
  const hostReceives = numericValue - platformFee

  const selectedSpace = spaces?.find((s) => s.id === selectedSpaceId)

  const canGenerate =
    selectedSpaceId && clientName.trim() && eventType && period && date && numericValue > 0

  function handleGenerate() {
    if (!canGenerate) return
    setGenerated(true)
    setCopied(false)
  }

  // Simula a URL gerada (em produção viria do backend)
  const paymentUrl = generated
    ? `${window.location.origin}/pagamento/${selectedSpaceId}?ref=${Date.now()}`
    : ''

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(paymentUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      const input = document.createElement('input')
      input.value = paymentUrl
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  function handleMoneyInput(raw: string) {
    const digits = raw.replace(/\D/g, '')
    const num = Number(digits)
    if (isNaN(num)) return
    const formatted = (num / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
    setValue(formatted)
  }

  function handleReset() {
    setGenerated(false)
    setClientName('')
    setClientEmail('')
    setEventType('')
    setPeriod('')
    setDate('')
    setGuests('')
    setValue('')
    setNotes('')
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-input bg-accent/10 text-accent">
          <LinkIcon className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl">Link de Pagamento</h1>
          <p className="text-sm text-content-muted">
            Gere um link para clientes que vieram por fora finalizarem o pagamento pelo site.
          </p>
        </div>
      </div>

      {/* Banner explicativo */}
      <div className="mt-6 rounded-card border border-accent/20 bg-accent/5 p-5">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent" />
          <div>
            <p className="font-medium text-content">
              Por que usar o link de pagamento?
            </p>
            <p className="mt-1 text-sm leading-relaxed text-content-muted">
              Quando o cliente paga pelo site, vocês dois ganham: o pagamento é protegido,
              o contrato digital é gerado automaticamente, o cliente pode avaliar o espaço
              (aumentando sua visibilidade), e seu espaço sobe no ranking de busca.
              Basta enviar o link por WhatsApp, e-mail ou qualquer outro canal.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {/* Formulário */}
        <div className="rounded-card border border-line bg-white p-5 lg:col-span-3">
          <h2 className="mb-4 text-lg">Dados da reserva</h2>

          <div className="space-y-4">
            <Select
              label="Espaço"
              placeholder="Selecione o espaço"
              options={spaceOptions}
              value={selectedSpaceId}
              onChange={(e) => setSelectedSpaceId(e.target.value)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Nome do cliente"
                placeholder="Nome completo"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
              />
              <Input
                label="E-mail do cliente (opcional)"
                type="email"
                placeholder="email@exemplo.com"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                label="Tipo de evento"
                placeholder="Selecione"
                options={eventTypeOptions}
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              />
              <Select
                label="Período"
                placeholder="Selecione"
                options={periodOptions}
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              />
              <Input
                label="Data do evento"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Número de convidados"
                type="number"
                min={1}
                placeholder="Ex.: 100"
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
              />
              <Input
                label="Valor total do aluguel"
                placeholder="R$ 0,00"
                value={value}
                onChange={(e) => handleMoneyInput(e.target.value)}
              />
            </div>

            <Textarea
              label="Observações (opcional)"
              placeholder="Detalhes extras sobre o evento, exigências especiais, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {/* Resumo de valores */}
          {numericValue > 0 && (
            <div className="mt-5 space-y-2 rounded-input border border-line bg-surface p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-content-muted">Valor do aluguel</span>
                <span>{formatBRL(numericValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-content-muted">
                  Taxa da plataforma ({(PLATFORM_FEE_RATE * 100).toFixed(0)}%)
                </span>
                <span className="text-error">− {formatBRL(platformFee)}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 font-medium">
                <span>Você recebe</span>
                <span className="text-success">{formatBRL(hostReceives)}</span>
              </div>
            </div>
          )}

          <div className="mt-5 flex gap-3">
            {!generated ? (
              <Button
                onClick={handleGenerate}
                disabled={!canGenerate}
                className="flex-1 sm:flex-none"
              >
                <LinkIcon className="h-4 w-4" />
                Gerar link de pagamento
              </Button>
            ) : (
              <Button variant="secondary" onClick={handleReset}>
                Gerar outro link
              </Button>
            )}
          </div>
        </div>

        {/* Preview / Link gerado */}
        <div className="space-y-4 lg:col-span-2">
          {generated ? (
            <>
              {/* Link gerado */}
              <div className="rounded-card border border-success/30 bg-success/5 p-5">
                <div className="flex items-center gap-2 text-success">
                  <Check className="h-5 w-5" />
                  <p className="font-medium">Link gerado com sucesso!</p>
                </div>
                <p className="mt-2 text-sm text-content-muted">
                  Envie este link para <strong>{clientName}</strong> finalizar o pagamento.
                  O valor será processado pelo Mercado Pago com total segurança.
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <input
                    readOnly
                    value={paymentUrl}
                    className="flex-1 truncate rounded-input border border-line bg-white px-3 py-2 text-sm"
                  />
                  <Button size="sm" onClick={() => void handleCopy()}>
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" /> Copiar
                      </>
                    )}
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Olá ${clientName}! Segue o link para finalizar sua reserva no ${selectedSpace?.name ?? 'espaço'}: ${paymentUrl}`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="secondary" size="sm">
                      <ExternalLink className="h-4 w-4" /> Enviar via WhatsApp
                    </Button>
                  </a>
                  <a
                    href={`mailto:${clientEmail}?subject=Finalize sua reserva&body=${encodeURIComponent(
                      `Olá ${clientName},\n\nSegue o link para finalizar sua reserva no ${selectedSpace?.name ?? 'espaço'}:\n${paymentUrl}\n\nAtenciosamente.`,
                    )}`}
                  >
                    <Button variant="secondary" size="sm">
                      <ExternalLink className="h-4 w-4" /> Enviar por e-mail
                    </Button>
                  </a>
                </div>
              </div>

              {/* QR Code simulado */}
              <div className="flex flex-col items-center rounded-card border border-line bg-white p-5">
                <QrCode className="h-32 w-32 text-content-muted" />
                <p className="mt-3 text-center text-sm text-content-muted">
                  QR Code para pagamento
                </p>
                <p className="mt-1 text-center text-xs text-content-muted">
                  O cliente pode escanear para abrir a página de pagamento direto no celular.
                </p>
              </div>
            </>
          ) : (
            /* Card de vantagens */
            <div className="rounded-card border border-line bg-white p-5">
              <h3 className="font-medium">O que o cliente recebe ao pagar pelo link</h3>
              <ul className="mt-4 space-y-3">
                <Benefit
                  icon={<Shield className="h-4 w-4" />}
                  title="Pagamento protegido"
                  desc="Processado pelo Mercado Pago com segurança total e opções de parcelamento."
                />
                <Benefit
                  icon={<svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor"><path d="M2 3h12v1H2V3zm0 3h9v1H2V6zm0 3h12v1H2V9zm0 3h6v1H2v-1z" /></svg>}
                  title="Contrato digital automático"
                  desc="Gerado na hora, com todos os dados da reserva e assinatura eletrônica."
                />
                <Benefit
                  icon={<Sparkles className="h-4 w-4" />}
                  title="Seu espaço sobe no ranking"
                  desc="Cada reserva confirmada pelo site melhora a posição do seu espaço nas buscas."
                />
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Benefit({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode
  title: string
  desc: string
}) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
        {icon}
      </span>
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-content-muted">{desc}</p>
      </div>
    </li>
  )
}
