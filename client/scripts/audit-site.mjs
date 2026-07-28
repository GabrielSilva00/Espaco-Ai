/**
 * Auditoria ao vivo do site (só leitura): abre cada rota pública em desktop e
 * mobile e coleta erros de console, requisições falhas, tempo de carga, meta
 * tags, rolagem horizontal e imagens quebradas.
 *
 * Uso:  node scripts/audit-site.mjs [baseUrl]
 * Saída: JSON no stdout + resumo legível no stderr.
 */
import { chromium, devices } from '@playwright/test'

const base = (process.argv[2] ?? 'https://www.gfespaco.com.br').replace(/\/$/, '')

const ROUTES = [
  '/',
  '/buscar',
  '/entrar',
  '/cadastrar',
  '/esqueci-senha',
  '/seja-anfitriao',
  '/privacidade',
  '/termos',
  '/quem-somos',
  '/rota-inexistente-404',
]

const IGNORE = /favicon|ERR_BLOCKED_BY_CLIENT|Download the React DevTools/i

async function auditRoute(context, route) {
  const page = await context.newPage()
  const consoleErrors = []
  const failedRequests = []
  const httpErrors = []

  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORE.test(m.text())) consoleErrors.push(m.text())
  })
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`))
  page.on('requestfailed', (r) => {
    if (IGNORE.test(r.url())) return
    // `<video>`/`<audio>` cancelam requisições por range de propósito: ERR_ABORTED em
    // mídia não é defeito. Contar como falha gera falso positivo.
    const isMedia = r.resourceType() === 'media' || /\.(mp4|webm|ogg|mp3)(\?|$)/i.test(r.url())
    const aborted = /ERR_ABORTED/i.test(r.failure()?.errorText ?? '')
    if (isMedia && aborted) return
    failedRequests.push(`${r.url()} — ${r.failure()?.errorText}`)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) httpErrors.push(`${r.status()} ${r.url()}`)
  })

  const started = Date.now()
  let status = 0
  try {
    const res = await page.goto(base + route, { waitUntil: 'load', timeout: 45_000 })
    status = res?.status() ?? 0
    await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {})
  } catch (err) {
    consoleErrors.push(`navegação falhou: ${err.message}`)
  }
  const loadMs = Date.now() - started

  const info = await page
    .evaluate(() => {
      const imgs = Array.from(document.images)
      return {
        title: document.title,
        description:
          document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') ?? null,
        h1Count: document.querySelectorAll('h1').length,
        headings: Array.from(document.querySelectorAll('h1,h2,h3')).map((h) => h.tagName),
        textLength: document.body.innerText.trim().length,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        brokenImages: imgs
          .filter((i) => i.complete && i.naturalWidth === 0)
          .map((i) => i.currentSrc || i.src),
        imagesWithoutAlt: imgs.filter((i) => !i.alt).length,
        inputsWithoutLabel: Array.from(document.querySelectorAll('input,select,textarea')).filter(
          (el) =>
            !el.getAttribute('aria-label') &&
            !el.getAttribute('aria-labelledby') &&
            !(el.id && document.querySelector(`label[for="${el.id}"]`)) &&
            !el.closest('label'),
        ).length,
        buttonsWithoutName: Array.from(document.querySelectorAll('button')).filter(
          (b) => !b.textContent?.trim() && !b.getAttribute('aria-label'),
        ).length,
      }
    })
    .catch(() => ({}))

  await page.close()
  return { route, status, loadMs, consoleErrors, failedRequests, httpErrors, ...info }
}

const browser = await chromium.launch()
const report = { base, when: new Date().toISOString(), viewports: {} }

for (const [name, opts] of [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['mobile', devices['Pixel 7']],
]) {
  const context = await browser.newContext({ ...opts, locale: 'pt-BR' })
  const results = []
  for (const route of ROUTES) results.push(await auditRoute(context, route))
  report.viewports[name] = results
  await context.close()
}

await browser.close()

console.log(JSON.stringify(report, null, 2))

for (const [vp, results] of Object.entries(report.viewports)) {
  console.error(`\n=== ${vp} ===`)
  for (const r of results) {
    const flags = []
    if (r.consoleErrors?.length) flags.push(`${r.consoleErrors.length} erro(s) console`)
    if (r.httpErrors?.length) flags.push(`${r.httpErrors.length} HTTP>=400`)
    if (r.failedRequests?.length) flags.push(`${r.failedRequests.length} req falha`)
    if (r.overflowX > 1) flags.push(`overflow ${r.overflowX}px`)
    if (r.brokenImages?.length) flags.push(`${r.brokenImages.length} img quebrada`)
    if (r.h1Count !== 1) flags.push(`h1=${r.h1Count}`)
    if (!r.description) flags.push('sem meta description')
    if (r.inputsWithoutLabel) flags.push(`${r.inputsWithoutLabel} input s/ label`)
    console.error(
      `${r.route.padEnd(24)} ${String(r.status).padEnd(4)} ${String(r.loadMs).padStart(6)}ms  ${flags.join(' | ') || 'ok'}`,
    )
  }
}
