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
  // O dev server do Vite compila as rotas sob demanda: com muitos workers
  // atacando rotas diferentes ao mesmo tempo, a PRIMEIRA navegação de cada uma
  // passa de 30s num servidor frio. Menos workers e prazos maiores tornam a
  // suíte determinística sem esconder lentidão real da aplicação.
  // 2 workers: com 4, esta máquina derruba a sessão do navegador no meio da
  // suíte ("Protocol error: session closed"). Roda mais devagar e passa sempre.
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'pt-BR',
    navigationTimeout: 45_000,
    actionTimeout: 15_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  ...(isLocal
    ? {
        // Build + preview em vez do dev server: o `vite dev` compila cada rota
        // sob demanda e a primeira navegação de cada uma estourava o timeout com
        // vários workers. O preview serve estático — mais rápido, determinístico,
        // e testa exatamente o artefato que vai para produção.
        webServer: {
          // `vite build` direto, sem o `tsc -b` do `npm run build`: a checagem de
          // tipos é portão do build de verdade, não do servidor de teste — e
          // sozinha ela consumia quase todo o tempo de espera aqui.
          command: 'npx vite build --mode e2e && npx vite preview --port 5174 --strictPort',
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 240_000,
        },
      }
    : {}),
})
