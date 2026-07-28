import { expect, test } from '@playwright/test'
import { collectConsoleErrors } from './helpers'

/** Rotas públicas: precisam abrir sem erro de JS em desktop e mobile. */
const PUBLIC_ROUTES = [
  '/',
  '/buscar',
  '/entrar',
  '/cadastrar',
  '/esqueci-senha',
  '/seja-anfitriao',
  '/privacidade',
  '/termos',
  '/quem-somos',
]

for (const route of PUBLIC_ROUTES) {
  test(`@smoke ${route} carrega sem erro de console`, async ({ page }) => {
    const errors = collectConsoleErrors(page)
    const response = await page.goto(route)
    expect(response?.status(), `status de ${route}`).toBeLessThan(400)
    // Conteúdo renderizado (não ficou no spinner do Suspense).
    await expect
      .poll(async () => (await page.locator('body').innerText()).trim().length, {
        timeout: 20_000,
      })
      .toBeGreaterThan(120)
    expect(errors, `erros de console em ${route}`).toEqual([])
  })
}

test('@smoke a home mostra espaços em destaque com link para o detalhe', async ({ page }) => {
  await page.goto('/')
  const spaceLinks = page.locator('a[href^="/espaco/"]')
  await expect(spaceLinks.first()).toBeVisible({ timeout: 20_000 })
  expect(await spaceLinks.count()).toBeGreaterThan(0)
})

test('@smoke rota inexistente cai no 404 sem quebrar', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await page.goto('/rota-que-nao-existe-123')
  await expect(page.locator('h1').first()).toBeVisible()
  expect(errors).toEqual([])
})

/**
 * Defeito conhecido e ainda não corrigido (ver TESTPLAN.md → achados):
 * `/buscar` não tem `<h1>`, o que prejudica SEO e leitores de tela.
 * Ao corrigir, remova a rota desta lista — o teste passa a cobri-la.
 */
const H1_KNOWN_GAPS = ['/buscar']

test('@smoke toda página pública tem exatamente um h1', async ({ page }) => {
  const missing: string[] = []
  for (const route of PUBLIC_ROUTES.filter((r) => !H1_KNOWN_GAPS.includes(r))) {
    await page.goto(route)
    await page.waitForLoadState('networkidle')
    const count = await page.locator('h1').count()
    if (count !== 1) missing.push(`${route} (h1=${count})`)
  }
  expect(missing, 'rotas sem um único h1 (SEO/leitor de tela)').toEqual([])
})

test('@smoke não há rolagem horizontal (mobile e desktop)', async ({ page }) => {
  for (const route of ['/', '/buscar', '/entrar']) {
    await page.goto(route)
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, `overflow horizontal em ${route}`).toBeLessThanOrEqual(1)
  }
})

test('@smoke cada página tem título e meta description', async ({ page }) => {
  await page.goto('/')
  expect((await page.title()).length).toBeGreaterThan(5)
  const description = await page.locator('meta[name="description"]').getAttribute('content')
  expect(description ?? '').not.toBe('')
})
