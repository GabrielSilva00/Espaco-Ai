/**
 * Auditoria de RLS (defensiva, só leitura/tentativas de escrita que DEVEM falhar).
 *
 * Usa apenas a chave pública `anon` do próprio front — ou seja, exatamente o
 * poder que qualquer visitante do site tem. O objetivo é provar que o banco não
 * expõe dado pessoal nem aceita escrita anônima.
 *
 * Uso: node scripts/audit-rls.mjs
 * Lê VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY do client/.env
 */
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)

const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
})

/** Tabelas que NÃO devem devolver linhas para o anônimo. */
const PRIVATE_TABLES = [
  'profiles',
  'host_profiles',
  'bookings',
  'transactions',
  'contracts',
  'messages',
  'favorites',
  'email_settings',
  'payment_links',
  'email_verification_codes',
]

/** Tabelas de leitura pública legítima (catálogo do site). */
const PUBLIC_TABLES = ['spaces', 'space_pricing', 'site_settings', 'reviews']

const results = []

for (const table of [...PRIVATE_TABLES, ...PUBLIC_TABLES]) {
  const { data, error } = await supabase.from(table).select('*').limit(3)
  results.push({
    check: `SELECT anônimo em ${table}`,
    expected: PRIVATE_TABLES.includes(table) ? '0 linhas ou erro' : 'leitura pública ok',
    got: error ? `erro: ${error.message}` : `${data?.length ?? 0} linha(s)`,
    leak: PRIVATE_TABLES.includes(table) && !error && (data?.length ?? 0) > 0,
  })
}

// Escrita anônima deve ser recusada em todas as tabelas sensíveis.
for (const [table, payload] of [
  ['profiles', { id: '00000000-0000-0000-0000-000000000000', name: 'x', email: 'x@x.com' }],
  ['spaces', { name: 'invasor', city: 'x', state: 'GO' }],
  ['site_settings', { id: 1, service_fee_rate: 0 }],
  ['bookings', { date: '2026-12-31' }],
]) {
  const { error } = await supabase.from(table).insert(payload)
  results.push({
    check: `INSERT anônimo em ${table}`,
    expected: 'recusado',
    got: error ? `recusado (${error.code ?? 'erro'})` : 'ACEITO',
    leak: !error,
  })
}

// UPDATE anônimo da taxa da plataforma (dinheiro) — deve ser recusado/no-op.
{
  const { data, error } = await supabase
    .from('site_settings')
    .update({ service_fee_rate: 0 })
    .eq('id', 1)
    .select()
  results.push({
    check: 'UPDATE anônimo de site_settings.service_fee_rate',
    expected: 'recusado ou 0 linhas afetadas',
    got: error ? `recusado (${error.code ?? 'erro'})` : `${data?.length ?? 0} linha(s) alterada(s)`,
    leak: !error && (data?.length ?? 0) > 0,
  })
}

// A função de checagem de documento não deve devolver dado de ninguém, só true/false.
{
  const { data, error } = await supabase.rpc('document_taken', { p_doc: '26880651062' })
  results.push({
    check: 'RPC document_taken (esperado: booleano, sem vazar identidade)',
    expected: 'true/false',
    got: error ? `erro: ${error.message}` : `${JSON.stringify(data)} (${typeof data})`,
    leak: !error && typeof data !== 'boolean',
  })
}

// Edge functions sensíveis sem token devem responder 401/403.
for (const fn of ['send-test-email', 'mp-refund', 'delete-account']) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  results.push({
    check: `POST ${fn} sem token`,
    expected: '401/403',
    got: String(res.status),
    leak: res.status < 400,
  })
}

const pad = (s, n) => String(s).padEnd(n)
console.log(pad('CHECK', 58), pad('ESPERADO', 34), 'OBTIDO')
for (const r of results) {
  console.log(
    `${r.leak ? '!! ' : '   '}${pad(r.check, 55)} ${pad(r.expected, 34)} ${r.got}`,
  )
}
const leaks = results.filter((r) => r.leak)
console.log(`\n${leaks.length === 0 ? 'OK — nenhum vazamento' : `FALHAS: ${leaks.length}`}`)
process.exit(leaks.length === 0 ? 0 : 1)
