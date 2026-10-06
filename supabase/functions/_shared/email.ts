// Helper de e-mail transacional. Dois back-ends, nesta ordem de preferência:
//   1) SMTP (ex.: Gmail) configurado no painel do admin → tabela email_settings
//      (lida aqui via service_role). Habilitado quando enabled + host/user/pass.
//   2) Resend (HTTP), via secrets RESEND_API_KEY / EMAIL_FROM — fallback.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(value: number): string {
  return BRL.format(value)
}

export function formatLongDate(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${iso}T12:00:00`),
  )
}

interface SendArgs {
  to: string
  subject: string
  html: string
}

interface SmtpSettings {
  smtp_host: string
  smtp_port: number
  smtp_user: string
  smtp_pass: string
  from_name: string
  from_email: string
}

/** Lê a config de SMTP (email_settings) via service_role. Null se não usar SMTP. */
async function loadSmtp(): Promise<SmtpSettings | null> {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  const admin = createClient(url, key)
  const { data } = await admin.from('email_settings').select('*').eq('id', 1).maybeSingle()
  const row = data as (SmtpSettings & { enabled: boolean }) | null
  if (row?.enabled && row.smtp_host && row.smtp_user && row.smtp_pass) return row
  return null
}

/** Envia via SMTP (Gmail etc.) usando denomailer. */
async function sendViaSmtp(cfg: SmtpSettings, { to, subject, html }: SendArgs): Promise<void> {
  const client = new SMTPClient({
    connection: {
      hostname: cfg.smtp_host,
      port: cfg.smtp_port,
      // 465 = TLS implícito; 587 = STARTTLS (denomailer negocia sozinho).
      tls: cfg.smtp_port === 465,
      auth: { username: cfg.smtp_user, password: cfg.smtp_pass },
    },
  })
  // No Gmail, o remetente precisa ser a própria conta autenticada.
  const fromEmail = cfg.from_email?.trim() ? cfg.from_email : cfg.smtp_user
  try {
    await client.send({
      from: `${cfg.from_name || 'GFespaço'} <${fromEmail}>`,
      to,
      subject,
      content: 'auto',
      html,
    })
  } finally {
    await client.close()
  }
}

/** Envia via Resend (HTTP). */
async function sendViaResend({ to, subject, html }: SendArgs): Promise<void> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) throw new Error('Nenhum back-end de e-mail configurado (SMTP ou RESEND_API_KEY)')
  const from = Deno.env.get('EMAIL_FROM') ?? 'GFespaço <onboarding@resend.dev>'
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html }),
  })
  if (!res.ok) {
    throw new Error(`Resend error: ${await res.text()}`)
  }
}

/** Envia um e-mail: usa SMTP (email_settings) se habilitado; senão, Resend. Lança em erro. */
export async function sendEmail(args: SendArgs): Promise<void> {
  const smtp = await loadSmtp()
  if (smtp) return sendViaSmtp(smtp, args)
  return sendViaResend(args)
}

interface BookingEmailData {
  clientName: string
  spaceName: string
  dateLong: string
  period: string
  total: number
  contractNumber?: string | null
}

/** Template HTML de confirmação de reserva (paleta do GFespaço). */
export function bookingConfirmationHtml(d: BookingEmailData): string {
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-size:22px;font-weight:700;color:#2C1810">GF<span style="color:#C4956A">espaço</span></div>
    <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
      <h1 style="margin:0 0 8px;font-size:22px;color:#2C1810">Reserva confirmada!</h1>
      <p style="margin:0 0 20px;color:#8C8279">Olá, ${escapeHtml(d.clientName)}. Seu evento está garantido.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#8C8279">Espaço</td><td style="padding:6px 0;text-align:right;font-weight:600">${escapeHtml(d.spaceName)}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Data</td><td style="padding:6px 0;text-align:right">${d.dateLong}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Período</td><td style="padding:6px 0;text-align:right">${d.period}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Total</td><td style="padding:6px 0;text-align:right;font-weight:700">${formatBRL(d.total)}</td></tr>
        ${d.contractNumber ? `<tr><td style="padding:6px 0;color:#8C8279">Contrato</td><td style="padding:6px 0;text-align:right">${escapeHtml(d.contractNumber)}</td></tr>` : ''}
      </table>
    </div>
    <p style="margin:20px 0 0;font-size:12px;color:#8C8279">GFespaço · intermediação de espaços para eventos</p>
  </div>
</body></html>`
}

interface HostBookingEmailData extends BookingEmailData {
  hostName: string
  /** Valor líquido que o anfitrião recebe (total − taxas). */
  net?: number
  /** Link para o painel (APP_URL + /anfitriao/painel). */
  panelUrl?: string | null
}

/** Aviso ao ANFITRIÃO de que uma reserva foi paga e está confirmada. */
export function newBookingHostHtml(d: HostBookingEmailData): string {
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-size:22px;font-weight:700;color:#2C1810">GF<span style="color:#C4956A">espaço</span></div>
    <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
      <h1 style="margin:0 0 8px;font-size:22px;color:#2C1810">Nova reserva confirmada!</h1>
      <p style="margin:0 0 20px;color:#8C8279">Olá, ${escapeHtml(d.hostName)}. ${escapeHtml(d.clientName)} reservou e pagou o seu espaço.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#8C8279">Espaço</td><td style="padding:6px 0;text-align:right;font-weight:600">${escapeHtml(d.spaceName)}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Data</td><td style="padding:6px 0;text-align:right">${d.dateLong}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Período</td><td style="padding:6px 0;text-align:right">${d.period}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Valor pago</td><td style="padding:6px 0;text-align:right">${formatBRL(d.total)}</td></tr>
        ${d.net !== undefined ? `<tr><td style="padding:6px 0;color:#8C8279">Você recebe</td><td style="padding:6px 0;text-align:right;font-weight:700">${formatBRL(d.net)}</td></tr>` : ''}
        ${d.contractNumber ? `<tr><td style="padding:6px 0;color:#8C8279">Contrato</td><td style="padding:6px 0;text-align:right">${escapeHtml(d.contractNumber)}</td></tr>` : ''}
      </table>
      ${d.panelUrl ? `<p style="margin:24px 0 0"><a href="${escapeHtml(d.panelUrl)}" style="display:inline-block;background:#9E5C26;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:999px">Abrir o painel</a></p>` : ''}
    </div>
    <p style="margin:20px 0 0;font-size:12px;color:#8C8279">GFespaço · intermediação de espaços para eventos</p>
  </div>
</body></html>`
}

interface CancellationEmailData extends BookingEmailData {
  /** Justificativa escrita pelo anfitrião (obrigatória na RPC host_cancel_booking). */
  reason: string
  /** Valor a devolver. 0 quando não houve pagamento a estornar. */
  refund: number
}

/** Template HTML de cancelamento pelo anfitrião (mesma paleta da confirmação). */
export function bookingCancellationHtml(d: CancellationEmailData): string {
  // `escapeHtml` no motivo: é texto livre digitado pelo anfitrião e vai para dentro
  // do HTML do e-mail.
  const reason = escapeHtml(d.reason)
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-size:22px;font-weight:700;color:#2C1810">GF<span style="color:#C4956A">espaço</span></div>
    <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
      <h1 style="margin:0 0 8px;font-size:22px;color:#2C1810">Sua reserva foi cancelada</h1>
      <p style="margin:0 0 20px;color:#8C8279">Olá, ${escapeHtml(d.clientName)}. O anfitrião cancelou esta reserva.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#8C8279">Espaço</td><td style="padding:6px 0;text-align:right;font-weight:600">${escapeHtml(d.spaceName)}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Data</td><td style="padding:6px 0;text-align:right">${d.dateLong}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Período</td><td style="padding:6px 0;text-align:right">${d.period}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Valor da reserva</td><td style="padding:6px 0;text-align:right">${formatBRL(d.total)}</td></tr>
        ${d.contractNumber ? `<tr><td style="padding:6px 0;color:#8C8279">Contrato</td><td style="padding:6px 0;text-align:right">${escapeHtml(d.contractNumber)}</td></tr>` : ''}
      </table>
      <div style="margin-top:20px;border-top:1px solid #E5DFD7;padding-top:16px">
        <p style="margin:0 0 6px;font-size:13px;color:#8C8279">Motivo informado pelo anfitrião</p>
        <p style="margin:0;font-size:14px;white-space:pre-wrap">${reason}</p>
      </div>
      <div style="margin-top:20px;border-radius:8px;background:#FAF8F5;padding:16px">
        ${
          d.refund > 0
            ? `<p style="margin:0;font-size:14px"><strong>Reembolso integral de ${formatBRL(d.refund)}</strong>. O valor volta pelo mesmo meio de pagamento. O prazo depende do seu banco ou da operadora do cartão.</p>`
            : `<p style="margin:0;font-size:14px">Não havia pagamento concluído nesta reserva, então não há valor a devolver. Se você pagou por fora da plataforma, fale com o anfitrião.</p>`
        }
      </div>
    </div>
    <p style="margin:20px 0 0;font-size:12px;color:#8C8279">GFespaço · intermediação de espaços para eventos</p>
  </div>
</body></html>`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
