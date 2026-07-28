import { expect, test } from '@playwright/test'
import { login } from './helpers'

/** Rotas que exigem sessão: anônimo deve cair em /entrar. */
const PROTECTED = [
  '/perfil',
  '/minhas-reservas',
  '/mensagens',
  '/checkout',
  '/anfitriao/painel',
  '/admin/taxa',
]

for (const route of PROTECTED) {
  test(`@smoke anônimo em ${route} vai para /entrar`, async ({ page }) => {
    await page.goto(route)
    await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 })
  })
}

test('cliente logado não acessa o painel do anfitrião', async ({ page }) => {
  await login(page, 'client')
  await page.goto('/anfitriao/painel')
  await expect(page).toHaveURL(/\/seja-anfitriao/, { timeout: 15_000 })
})

test('cliente logado não acessa o painel do desenvolvedor', async ({ page }) => {
  await login(page, 'client')
  await page.goto('/admin/taxa')
  await expect(page).toHaveURL(/\/$|\/#/, { timeout: 15_000 })
  await expect(page.getByText(/taxa de serviço/i)).toHaveCount(0)
})

test('anfitrião não acessa o painel do desenvolvedor', async ({ page }) => {
  await login(page, 'host')
  await page.goto('/admin/anfitrioes')
  await expect(page).not.toHaveURL(/\/admin/, { timeout: 15_000 })
})

test('logado não volta para as telas de visitante', async ({ page }) => {
  await login(page, 'client')
  await page.goto('/entrar')
  await expect(page).not.toHaveURL(/\/entrar/, { timeout: 15_000 })
  await page.goto('/cadastrar')
  await expect(page).not.toHaveURL(/\/cadastrar/, { timeout: 15_000 })
})

test('cadastro rejeita CPF inválido antes de enviar', async ({ page }) => {
  await page.goto('/cadastrar')
  const cpf = page.locator('input').filter({ hasNot: page.locator('[type="password"]') })
  void cpf
  // Preenche o CPF pelo rótulo e força a validação.
  const cpfField = page.getByLabel(/cpf/i).first()
  await cpfField.fill('111.111.111-11')
  await cpfField.blur()
  await page.getByRole('button', { name: /continuar|avançar|próximo/i }).first().click()
  await expect(page.getByText(/cpf inválido/i)).toBeVisible({ timeout: 10_000 })
})
