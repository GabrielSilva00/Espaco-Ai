/**
 * Gera os prints da ajuda contextual (botão "i") em public/help/<id>-<n>.png.
 *
 * Uso (com o site rodando em modo demonstração):
 *   VITE_USE_SUPABASE=false npx vite --port 5174      # em outro terminal
 *   node scripts/capture-help.mjs [http://localhost:5174]
 *   python scripts/help-to-webp.py                      # converte para .webp
 *
 * Usa o Chrome instalado na máquina (playwright-core, sem baixar navegador).
 * Cada passo destaca o campo com um contorno caramelo e recorta a área ao redor.
 */
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = process.argv[2] ?? 'http://localhost:5174'
const OUT = fileURLToPath(new URL('../public/help/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const failures = []

async function newContext(email) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce', // sem animações e vídeo parado no pôster
    locale: 'pt-BR',
  })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    const css = `
      button[title="Como funciona esta página"]{display:none!important}
      [data-sonner-toaster]{display:none!important}
      [data-hl]{outline:3px solid #9E5C26!important;outline-offset:4px!important;border-radius:12px}
      *{caret-color:transparent!important}`
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style')
      s.textContent = css
      document.head.appendChild(s)
    })
  })
  if (email) {
    await go(page, '/entrar')
    await page.fill('input[type=email]', email)
    await page.fill('input[autocomplete="current-password"]', 'demo')
    await page.click('form button[type=submit]')
    await page.waitForURL((u) => !u.pathname.startsWith('/entrar'), { timeout: 15000 })
  }
  return { ctx, page }
}

async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
}

/** Destaca `locator` e salva o recorte em <id>-<n>.png. Sem locator = topo da tela. */
// ONLY=id1,id2 recaptura só essas páginas
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null

async function shot(page, id, n, locator, opts = {}) {
  const name = `${id}-${n}.png`
  if (ONLY && !ONLY.includes(id)) return
  try {
    await page.evaluate(() => document.querySelectorAll('[data-hl]').forEach((e) => e.removeAttribute('data-hl')))
    let clip
    if (locator) {
      const el = locator.first()
      await el.waitFor({ state: 'visible', timeout: 8000 })
      await el.scrollIntoViewIfNeeded()
      await el.evaluate((e) => e.setAttribute('data-hl', ''))
      await page.waitForTimeout(150)
      const b = await el.boundingBox()
      const vw = 1280
      const vh = 800
      const pad = opts.pad ?? 28
      let w = Math.max(b.width + pad * 2, opts.minW ?? 760)
      let h = Math.min(Math.max(b.height + pad * 2, opts.minH ?? 380), opts.maxH ?? 720)
      w = Math.min(w, vw)
      let x = Math.max(0, Math.min(b.x + b.width / 2 - w / 2, vw - w))
      let y = Math.max(0, b.y - pad)
      if (y + h > vh) y = Math.max(0, vh - h)
      clip = { x, y, width: w, height: h }
    } else {
      await page.evaluate(() => window.scrollTo(0, 0))
      clip = { x: 0, y: 0, width: 1280, height: 720 }
    }
    await page.screenshot({ path: OUT + name, clip })
    console.log('ok   ', name)
  } catch (e) {
    failures.push(name)
    console.log('FALHA', name, String(e).split('\n')[0])
  }
}

const has = (page, sel, text) => page.locator(sel, { hasText: text })

// ───────────────────────── Visitante ─────────────────────────
{
  const { ctx, page } = await newContext(null)

  await go(page, '/buscar')
  await shot(page, 'buscar', 1, page.locator('div.mt-5.grid'))
  await shot(page, 'buscar', 2, page.locator('aside[aria-label="Filtros"]'), { maxH: 720 })
  await shot(page, 'buscar', 3, page.locator('div.mb-4:has(select[aria-label="Ordenar por"])'))
  await shot(page, 'buscar', 4, page.locator('main article'))

  await go(page, '/espaco/villa-jardim-imperial')
  const hostHref = await page.locator('a:has-text("Ver perfil")').first().getAttribute('href').catch(() => null)
  await shot(page, 'espaco', 1, page.locator('main div.relative:has(button:has-text("fotos"))'), { maxH: 560 })
  await shot(page, 'espaco', 2, page.locator('#disponibilidade'))
  // Monta uma reserva para o card ficar completo
  const cal = page.locator('#disponibilidade')
  await cal.locator('button[aria-label*="róximo"]').first().click().catch(() => {})
  await cal.locator('button:not([disabled])').filter({ hasText: /^1[0-9]$/ }).nth(2).click().catch(() => {})
  await page.fill('#guests-input', '80').catch(() => {})
  await page.waitForTimeout(300)
  await shot(page, 'espaco', 3, page.locator('#reservar'), { maxH: 720 })
  await shot(page, 'espaco', 4, page.locator('#reservar div.border-t.px-5').last())

  if (hostHref) {
    await go(page, hostHref)
    await shot(page, 'anfitriao-publico', 1, page.locator('main h1').locator('xpath=ancestor::div[2]'))
    await shot(page, 'anfitriao-publico', 2, page.locator('main article').first().locator('xpath=..'))
  }

  await go(page, '/seja-anfitriao')
  await shot(page, 'seja-anfitriao', 1, null)
  await shot(page, 'seja-anfitriao', 2, page.locator('main form, main section:nth-of-type(2)'))

  await go(page, '/quem-somos')
  await shot(page, 'quem-somos', 1, null)
  await shot(page, 'quem-somos', 2, page.locator('section[aria-labelledby="sobre-como"] > div'))

  await go(page, '/termos')
  await shot(page, 'legal', 1, null)

  await go(page, '/entrar')
  await shot(page, 'entrar', 1, page.locator('nav[aria-label="Conta"]'))
  await shot(page, 'entrar', 2, page.locator('main form'))
  await go(page, '/cadastrar')
  await shot(page, 'cadastrar', 1, page.locator('main form'), { maxH: 720 })
  await shot(page, 'cadastrar', 2, page.locator('main [aria-label="Etapas"]'))
  await go(page, '/esqueci-senha')
  await shot(page, 'esqueci-senha', 1, page.locator('main form'))
  await ctx.close()
}

// ───────────────────────── Cliente ─────────────────────────
{
  const { ctx, page } = await newContext('maria.silva@email.com')

  await go(page, '/espaco/villa-jardim-imperial')
  const cal = page.locator('#disponibilidade')
  await cal.locator('button[aria-label*="róximo"]').first().click().catch(() => {})
  await cal.locator('button:not([disabled])').filter({ hasText: /^1[0-9]$/ }).nth(3).click().catch(() => {})
  await page.fill('#guests-input', '80').catch(() => {})
  await page.locator('#reservar button:has-text("Reservar agora")').click()
  await page.waitForURL('**/checkout')
  await page.waitForTimeout(600)
  await shot(page, 'checkout', 1, page.locator('[aria-label="Etapas"]').first())
  await shot(page, 'checkout', 2, has(page, 'section', 'Regras da casa'))
  await shot(page, 'checkout', 3, has(page, 'section', 'Contrato de locação'))
  await shot(page, 'checkout', 4, page.locator('aside[aria-label="Resumo da reserva"]'), { maxH: 720 })

  // Conclui para capturar confirmação e contrato
  try {
    await page.locator('input[type=checkbox]').first().check()
    await page.click('button:has-text("Ler contrato completo")')
    await page.click('[role=dialog] button:has-text("Li e aceito o contrato")')
    await page.locator('button:has-text("Continuar para o pagamento"):visible').first().click()
    await page.waitForURL('**/confirmacao/**', { timeout: 15000 })
    await page.waitForTimeout(1500)
    await shot(page, 'confirmacao', 1, page.locator('main h1'))
    await shot(page, 'confirmacao', 2, page.locator('main div.rounded-card:has-text("Nº do contrato")'))
    await shot(page, 'confirmacao', 3, page.locator('main div.grid:has(a:has-text("Ver contrato"))'))
    await page.click('a:has-text("Ver contrato")')
    await page.waitForURL('**/contrato/**')
    await page.waitForTimeout(1500)
    await shot(page, 'contrato', 1, page.locator('.contract-doc'), { maxH: 640 })
    await shot(page, 'contrato', 2, page.locator('button:has-text("Baixar PDF")').locator('xpath=..'))
  } catch (e) {
    console.log('fluxo de confirmação:', String(e).split('\n')[0])
  }

  await go(page, '/minhas-reservas')
  await shot(page, 'reservas', 1, page.locator('[role=tablist]'))
  await shot(page, 'reservas', 2, page.locator('main div.space-y-4 > div').first())
  const pay = page.locator('button:has-text("Pagar")').first()
  if (await pay.count()) {
    await pay.click()
    await page.waitForURL('**/pagar')
    await page.waitForTimeout(800)
    await shot(page, 'pagar-reserva', 1, page.locator('main div.min-w-0.flex-1').first())
    await shot(page, 'pagar-reserva', 2, page.locator('aside[aria-label="Resumo da reserva"]'))
  }

  await go(page, '/mensagens')
  await shot(page, 'mensagens', 1, page.locator('main aside'), { maxH: 640 })
  await page.locator('main aside li button').first().click().catch(() => {})
  await page.waitForTimeout(500)
  await shot(page, 'mensagens', 2, page.locator('form:has(#chat-composer)'))

  await go(page, '/perfil')
  await shot(page, 'perfil', 1, page.locator('main h1').locator('xpath=ancestor::div[2]'))
  await shot(page, 'perfil', 2, page.locator('[role=tablist]'))
  await go(page, '/perfil?tab=dados')
  await shot(page, 'perfil', 3, page.locator('main form'), { maxH: 720 })
  await ctx.close()
}

// ───────────────────────── Anfitrião ─────────────────────────
{
  const { ctx, page } = await newContext('roberto.lima@email.com')

  await go(page, '/anfitriao/painel')
  await shot(page, 'painel', 1, page.locator('main div.grid').first())
  await shot(page, 'painel', 2, has(page, 'section', 'Receita dos últimos'))
  await shot(page, 'painel', 3, has(page, 'section', 'Próximas reservas'))
  await shot(page, 'painel', 4, page.locator('aside').first(), { maxH: 720, minW: 600 })

  await go(page, '/anfitriao/calendario')
  await shot(page, 'calendario', 1, page.locator('main h1').locator('xpath=ancestor::div[2]'))
  await shot(page, 'calendario', 2, page.locator('main div:has(> span:has-text("Bloqueado"))').last())
  await shot(page, 'calendario', 3, page.locator('main div.grid.grid-cols-7').last(), { maxH: 640 })

  await go(page, '/anfitriao/espacos')
  await shot(page, 'espacos', 1, page.locator('main a:has-text("Cadastrar espaço")'))
  await shot(page, 'espacos', 2, page.locator('main a:has-text("Editar")').first().locator('xpath=ancestor::div[3]'))

  const editHref = await page.locator('main a:has-text("Editar")').first().getAttribute('href').catch(() => null)
  if (editHref) {
    await go(page, editHref)
    await shot(page, 'editor', 1, page.locator('main ol').first())
    await shot(page, 'editor', 2, page.locator('main input').first().locator('xpath=ancestor::div[3]'), { maxH: 720 })
    await page.locator('main ol li button').nth(2).click().catch(() => {})
    await page.waitForTimeout(400)
    await shot(page, 'editor', 3, page.locator('main div.space-y-2:has(> p:has-text("Valores e horários"))'), { maxH: 720 })
  }

  await go(page, '/anfitriao/financeiro')
  await shot(page, 'financeiro', 1, page.locator('main div.grid').first())
  await shot(page, 'financeiro', 2, page.locator('main table'), { maxH: 640 })

  await go(page, '/anfitriao/contratos')
  await shot(page, 'contratos', 1, page.locator('main input').first().locator('xpath=ancestor::div[2]'))
  await shot(page, 'contratos', 2, page.locator('main a:has-text("Abrir")').first().locator('xpath=..'))

  await go(page, '/anfitriao/link-pagamento')
  await shot(page, 'link-pagamento', 1, null)
  await shot(page, 'link-pagamento', 2, page.locator('main ul, main table').first(), { maxH: 640 })

  await go(page, '/anfitriao/contrato-modelo')
  await shot(page, 'contrato-modelo', 1, null)
  await page.locator('main button:has-text("Editar")').first().click().catch(() => {})
  await page.waitForTimeout(500)
  await shot(page, 'contrato-modelo', 2, page.locator('main h1:has-text("Editar modelo")').locator('xpath=..'), { maxH: 720 })

  await go(page, '/anfitriao/configuracoes')
  await shot(page, 'configuracoes', 1, page.locator('[role=tablist]'))
  await page.locator('[role=tab]:has-text("Recebimento")').click().catch(() => {})
  await page.waitForTimeout(400)
  await shot(page, 'configuracoes', 2, has(page, 'main section', 'Mercado Pago'), { maxH: 640 })
  await ctx.close()
}

// ───────────────────────── Desenvolvedor (admin) ─────────────────────────
{
  const { ctx, page } = await newContext('dev@gfespaco.com.br')
  const admin = [
    ['admin-anfitrioes', '/admin/anfitrioes', 'main table'],
    ['admin-contato', '/admin/contato', 'main form'],
    ['admin-redes', '/admin/redes-sociais', 'main form'],
    ['admin-taxa', '/admin/taxa', 'main form'],
    ['admin-email', '/admin/email', 'main form'],
    ['admin-dev', '/admin/desenvolvedor', 'main form'],
  ]
  for (const [id, path, sel] of admin) {
    await go(page, path)
    await shot(page, id, 1, page.locator(sel), { maxH: 640 })
  }
  await ctx.close()
}

await browser.close()
console.log(failures.length ? `\nFalharam ${failures.length}: ${failures.join(', ')}` : '\nTodos os prints gerados.')
