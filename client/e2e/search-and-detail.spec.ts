import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Abaixo de `lg` os filtros ficam numa gaveta ("Filtros"); no desktop estão na
 * sidebar. Este helper garante que os campos estejam acessíveis nos dois casos.
 */
async function openFilters(page: Page) {
  // Espera a página montar ANTES de decidir se a gaveta existe: com
  // `domcontentloaded` o React ainda não renderizou, e um `isVisible()`
  // prematuro faz este helper pular a abertura sem avisar.
  await expect(page.getByPlaceholder('Nome do espaço').first()).toBeAttached({ timeout: 25_000 })
  const toggle = page.getByRole('button', { name: /^filtros$/i })
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click()
    await expect(field(page, 'Cidade')).toBeVisible({ timeout: 15_000 })
    // A gaveta entra animada; sem isso o fill pode cair num elemento em trânsito.
    await page.waitForTimeout(400)
  }
}

/**
 * Campo visível com aquele placeholder. Necessário porque a sidebar de filtros e
 * a gaveta mobile coexistem no DOM (uma escondida), duplicando os placeholders.
 */
function field(page: Page, placeholder: string) {
  return page.getByPlaceholder(placeholder).locator('visible=true').first()
}

test('@smoke a busca lista espaços e leva ao detalhe', async ({ page }) => {
  await page.goto('/buscar')

  const results = page.locator('a[href^="/espaco/"]')
  await expect(results.first()).toBeVisible({ timeout: 25_000 })
  const total = await results.count()
  expect(total).toBeGreaterThan(0)

  await results.first().click()
  await expect(page).toHaveURL(/\/espaco\//)
  await expect(page.locator('h1').first()).toBeVisible()
  // Preço de vitrine aparece na página do espaço.
  await expect(page.getByText(/R\$/).first()).toBeVisible()
})

test('@smoke filtrar por uma cidade que existe mantém resultados só dessa cidade', async ({
  page,
}) => {
  await page.goto('/buscar')
  await expect(page.locator('a[href^="/espaco/"]').first()).toBeVisible({ timeout: 25_000 })

  // Descobre uma cidade real a partir do primeiro resultado (não depende de seed).
  const firstCard = page.locator('a[href^="/espaco/"]').first()
  const cardText = (await firstCard.innerText()).split('\n').map((l) => l.trim())
  const cityLine = cardText.find((l) => /,\s*[A-Z]{2}$/.test(l))
  test.skip(!cityLine, 'card não expõe a cidade no texto')
  const city = cityLine!.split(',')[0]

  await openFilters(page)
  await field(page, 'Cidade').fill(city)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1500)

  const cards = page.locator('a[href^="/espaco/"]')
  const count = await cards.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    expect(await cards.nth(i).innerText()).toContain(city)
  }
})

test('busca sem resultado mostra estado vazio, não erro', async ({ page }) => {
  await page.goto('/buscar')
  await openFilters(page)
  const nameField = field(page, 'Nome do espaço')
  await expect(nameField).toBeVisible({ timeout: 15_000 })
  await nameField.fill('zzzzz-nao-existe-zzzzz')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/nenhum espaço encontrado/i)).toBeVisible({ timeout: 20_000 })
  expect(await page.locator('a[href^="/espaco/"]').count()).toBe(0)
})

test('@smoke checkout sem sessão manda para o login', async ({ page }) => {
  await page.goto('/checkout')
  await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 })
})
