import { test as base, expect } from '@playwright/test'

/**
 * `page.goto` padrão do Playwright espera o evento `load`, que numa página com
 * o vídeo do hero (4,5 MB) só dispara depois do download do vídeo — e sob
 * paralelismo isso estourava o timeout. Para um SPA, `domcontentloaded` é o
 * ponto certo: o React monta em seguida e os `expect` já esperam sozinhos.
 *
 * Use `test` e `expect` daqui em vez de '@playwright/test' nos specs.
 */
export const test = base.extend({
  // O 2º parâmetro é o `use` do Playwright, renomeado para `run`: com o nome
  // original o oxlint o confunde com o hook `use` do React e falha o lint.
  page: async ({ page }, run) => {
    const goto = page.goto.bind(page)
    page.goto = ((url: string, options?: Parameters<typeof goto>[1]) =>
      goto(url, { waitUntil: 'domcontentloaded', ...options })) as typeof page.goto
    await run(page)
  },
})

export { expect }
