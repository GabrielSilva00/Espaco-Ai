import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

/**
 * Configuração dos testes de unidade/componentes (Vitest + jsdom).
 * Separada de `vite.config.ts` para não carregar o bloco `test` no build.
 * Os E2E ficam em `e2e/` e rodam pelo Playwright (`playwright.config.ts`).
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    // `threads` em vez do padrão `forks`: em máquina lenta o spawn de processos
    // estoura o "Timeout waiting for worker to respond" e derruba um arquivo
    // aleatório da suíte (falso vermelho). Worker thread é bem mais barato.
    pool: 'threads',
  },
})
