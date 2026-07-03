// CORS liberado (`*`) é seguro aqui: as functions autenticam por Bearer token
// (Authorization), não por cookie. Sem credenciais automáticas, uma origem
// externa não consegue agir em nome do usuário. NÃO adicione
// 'Access-Control-Allow-Credentials: true' junto com '*'.
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

export const MP_API = 'https://api.mercadopago.com'

/** Cabeçalho JSON + CORS para respostas das functions. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
