import type { Page } from '@playwright/test'

/** Contas do seed mock (a senha é ignorada pela impl mock). */
export const ACCOUNTS = {
  client: { email: 'maria.silva@email.com', password: 'qualquer1' },
  host: { email: 'roberto.lima@email.com', password: 'qualquer1' },
  admin: { email: 'dev@gfespaco.com.br', password: 'qualquer1' },
} as const

/** Faz login pelo formulário e espera sair de /entrar. */
export async function login(page: Page, who: keyof typeof ACCOUNTS) {
  const { email, password } = ACCOUNTS[who]
  await page.goto('/entrar')
  await page.getByPlaceholder('voce@email.com').fill(email)
  await page.locator('input[type="password"]').first().fill(password)
  await page.getByRole('button', { name: /entrar/i }).click()
  await page.waitForURL((url) => !url.pathname.startsWith('/entrar'), { timeout: 15_000 })
}

/** Erros de console que interessam (ruído de terceiros é filtrado). */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (/favicon|ERR_BLOCKED_BY_CLIENT|picsum|unsplash/i.test(text)) return
    errors.push(text)
  })
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  return errors
}
