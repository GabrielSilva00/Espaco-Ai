// Helper de e-mail transacional (Resend).
// Secrets: RESEND_API_KEY, EMAIL_FROM (ex.: "EspaçoAI <reservas@seudominio.com>").
// Em teste, o Resend permite "onboarding@resend.dev" enviando para o seu próprio e-mail.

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

/** Envia um e-mail via Resend. Lança em caso de erro. */
export async function sendEmail({ to, subject, html }: SendArgs): Promise<void> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) throw new Error('RESEND_API_KEY não configurado')
  const from = Deno.env.get('EMAIL_FROM') ?? 'EspaçoAI <onboarding@resend.dev>'

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html }),
  })
  if (!res.ok) {
    throw new Error(`Resend error: ${await res.text()}`)
  }
}

interface BookingEmailData {
  clientName: string
  spaceName: string
  dateLong: string
  period: string
  total: number
  contractNumber?: string | null
}

/** Template HTML de confirmação de reserva (paleta do EspaçoAI). */
export function bookingConfirmationHtml(d: BookingEmailData): string {
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
  <div style="max-width:560px;margin:0 auto;padding:32px 24px">
    <div style="font-size:22px;font-weight:700;color:#2C1810">espaço<span style="color:#C4956A">ai</span></div>
    <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
      <h1 style="margin:0 0 8px;font-size:22px;color:#2C1810">Reserva confirmada!</h1>
      <p style="margin:0 0 20px;color:#8C8279">Olá, ${d.clientName}. Seu evento está garantido.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        <tr><td style="padding:6px 0;color:#8C8279">Espaço</td><td style="padding:6px 0;text-align:right;font-weight:600">${d.spaceName}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Data</td><td style="padding:6px 0;text-align:right">${d.dateLong}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Período</td><td style="padding:6px 0;text-align:right">${d.period}</td></tr>
        <tr><td style="padding:6px 0;color:#8C8279">Total</td><td style="padding:6px 0;text-align:right;font-weight:700">${formatBRL(d.total)}</td></tr>
        ${d.contractNumber ? `<tr><td style="padding:6px 0;color:#8C8279">Contrato</td><td style="padding:6px 0;text-align:right">${d.contractNumber}</td></tr>` : ''}
      </table>
    </div>
    <p style="margin:20px 0 0;font-size:12px;color:#8C8279">EspaçoAI · intermediação de espaços para eventos</p>
  </div>
</body></html>`
}
