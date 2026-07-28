import { expect, test } from '@playwright/test'
import { collectConsoleErrors, login } from './helpers'

/**
 * Fluxo crítico do cliente: busca → detalhe → escolher data/convidados →
 * checkout. Para antes de qualquer pagamento (não toca no Mercado Pago).
 * Roda só contra o ambiente local em modo mock (não é @smoke).
 */
test('reserva: do detalhe do espaço até o checkout', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await login(page, 'client')

  await page.goto('/buscar')
  const firstSpace = page.locator('a[href^="/espaco/"]').first()
  await expect(firstSpace).toBeVisible({ timeout: 25_000 })
  await firstSpace.click()
  await expect(page).toHaveURL(/\/espaco\//)

  // Escolhe o primeiro dia disponível do calendário (aria-label "… — disponível").
  const availableDay = page
    .locator('button[aria-label*="disponível"]:not([disabled])')
    .filter({ hasNotText: /indisponível/ })
    .first()
  await expect(availableDay).toBeVisible({ timeout: 20_000 })
  await availableDay.click()

  // Número de convidados é obrigatório para liberar o botão.
  const guests = page.getByPlaceholder(/convidados/i).first()
  await expect(guests).toBeVisible()
  await guests.fill('10')

  const reserve = page.getByRole('button', { name: /reservar agora/i })
  await expect(reserve).toBeEnabled({ timeout: 10_000 })
  await reserve.click()

  await expect(page).toHaveURL(/\/checkout/, { timeout: 20_000 })
  await expect(page.getByRole('heading', { name: /finalizar reserva/i })).toBeVisible()
  await expect(page.getByText(/R\$/).first()).toBeVisible()

  expect(errors).toEqual([])
})

test('o total do checkout não inclui a comissão da plataforma', async ({ page }) => {
  await login(page, 'client')
  await page.goto('/buscar')
  const firstSpace = page.locator('a[href^="/espaco/"]').first()
  await expect(firstSpace).toBeVisible({ timeout: 25_000 })
  await firstSpace.click()

  await page
    .locator('button[aria-label*="disponível"]:not([disabled])')
    .filter({ hasNotText: /indisponível/ })
    .first()
    .click()
  await page.getByPlaceholder(/convidados/i).first().fill('10')
  await page.getByRole('button', { name: /reservar agora/i }).click()
  await expect(page).toHaveURL(/\/checkout/, { timeout: 20_000 })

  // A taxa de serviço é comissão do anfitrião: não deve aparecer para o cliente.
  await expect(page.getByText(/taxa de serviço/i)).toHaveCount(0)
})
