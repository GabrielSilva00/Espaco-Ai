import { defineConfig, devices } from '@playwright/test'

/**
 * E2E do GFespaço.
 *
 * Padrão: sobe o dev server em modo MOCK (`--mode e2e` carrega `.env.e2e` com
 * `VITE_USE_SUPABASE=false`), o que deixa os dados determinísticos e não toca
 * em produção.
 *
 * Contra produção: `E2E_BASE_URL=https://www.gfespaco.com.br npm run e2e:smoke`
 * (só os testes marcados `@smoke`, todos de leitura).
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5174'
const isLocal = baseURL.includes('localhost')

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  ...(isLocal
    ? {
        webServer: {
          command: 'npm run dev -- --mode e2e --port 5174 --strictPort',
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : {}),
})
