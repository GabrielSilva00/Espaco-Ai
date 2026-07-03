// Utilidades de HMAC-SHA256 (assinatura do state do OAuth e validação de webhook).

export async function hmacHex(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/** Comparação de strings em tempo (quase) constante. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// deno-lint-ignore no-explicit-any
type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: any }> }

/**
 * Rate limit via função SQL rl_hit. Retorna true se permitido.
 * Fail-open POR ESCOLHA: se a checagem falhar (ex.: DB indisponível), preferimos
 * disponibilidade a bloquear o usuário. É uma proteção contra abuso, não um
 * controle de segurança crítico — a autorização real está nas policies/checagens
 * de cada function. NÃO use este resultado como única barreira de acesso.
 */
export async function rateLimitOk(
  client: RpcClient,
  bucket: string,
  max: number,
  windowSeconds: number,
): Promise<boolean> {
  try {
    const { data } = await client.rpc('rl_hit', {
      p_bucket: bucket,
      p_max: max,
      p_window_seconds: windowSeconds,
    })
    return data !== false
  } catch {
    return true
  }
}
