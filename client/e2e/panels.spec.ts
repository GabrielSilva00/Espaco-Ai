import { expect, test } from '@playwright/test'
import { collectConsoleErrors, login } from './helpers'

const HOST_ROUTES = [
  '/anfitriao/painel',
  '/anfitriao/calendario',
  '/anfitriao/financeiro',
  '/anfitriao/espacos',
  '/anfitriao/contratos',
  '/anfitriao/link-pagamento',
  '/anfitriao/contrato-modelo',
  '/anfitriao/configuracoes',
]

const ADMIN_ROUTES = [
  '/admin/anfitrioes',
  '/admin/contato',
  '/admin/redes-sociais',
  '/admin/taxa',
  '/admin/email',
  '/admin/desenvolvedor',
]

test('painel do anfitrião abre todas as páginas sem erro', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await login(page, 'host')
  for (const route of HOST_ROUTES) {
    await page.goto(route)
    await expect(page, `redirecionado fora de ${route}`).toHaveURL(new RegExp(route))
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 20_000 })
  }
  expect(errors).toEqual([])
})

test('painel do desenvolvedor abre todas as páginas sem erro', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await login(page, 'admin')
  for (const route of ADMIN_ROUTES) {
    await page.goto(route)
    await expect(page, `redirecionado fora de ${route}`).toHaveURL(new RegExp(route))
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 20_000 })
  }
  expect(errors).toEqual([])
})

test('a página da taxa mostra o valor configurado (12% por padrão)', async ({ page }) => {
  await login(page, 'admin')
  await page.goto('/admin/taxa')
  const feeInput = page.locator('input[type="number"]').first()
  await expect(feeInput).toBeVisible({ timeout: 20_000 })
  expect(Number(await feeInput.inputValue())).toBeGreaterThan(0)
})

test('cliente vê suas reservas e o perfil', async ({ page }) => {
  const errors = collectConsoleErrors(page)
  await login(page, 'client')
  for (const route of ['/minhas-reservas', '/perfil', '/mensagens']) {
    await page.goto(route)
    await expect(page).toHaveURL(new RegExp(route))
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 20_000 })
  }
  expect(errors).toEqual([])
})
