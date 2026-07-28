# TESTPLAN — GFespaço (EspaçoAI)

Plano de testes vivo do site. Atualize junto com o código: teste que virou obsoleto
mente, e mentira em teste é pior que ausência de teste.

## Como rodar

```bash
cd client

npm run build      # portão principal: tipos (app + testes) e bundle
npm run lint       # oxlint
npm test           # unidade + componentes (Vitest + jsdom)
npm run test:watch # idem, em watch
npm run e2e        # E2E completo (sobe o dev server em modo MOCK na porta 5174)
npm run e2e:smoke  # só os testes @smoke (leitura); use contra produção

# E2E contra produção (só @smoke, nada de escrita):
#   Bash:       E2E_BASE_URL=https://www.gfespaco.com.br npm run e2e:smoke
#   PowerShell: $env:E2E_BASE_URL="https://www.gfespaco.com.br"; npm run e2e:smoke

# Auditorias (scripts avulsos, só leitura)
node scripts/audit-site.mjs https://www.gfespaco.com.br   # console/rede/SEO/a11y, desktop+mobile
node scripts/audit-rls.mjs                                # RLS e edge functions com a chave anon
```

Camadas e onde vive cada coisa:

| Camada | Ferramenta | Arquivos |
|---|---|---|
| Unidade (regras de negócio) | Vitest | `client/src/**/*.test.ts` |
| Componentes/rotas | Vitest + Testing Library | `client/src/routes/guards.test.tsx` |
| Contrato da camada de serviços | Vitest | `client/src/services/parity.test.ts` |
| E2E de fluxo | Playwright | `client/e2e/*.spec.ts` |
| Auditoria de produção | Playwright (script) | `client/scripts/audit-site.mjs` |
| Segurança de dados | supabase-js (script) | `client/scripts/audit-rls.mjs` |

Configuração: `client/vitest.config.ts`, `client/playwright.config.ts`,
`client/tsconfig.test.json` (os testes têm tsconfig próprio para não afrouxar o do app),
`client/.env.e2e` (força `VITE_USE_SUPABASE=false` nos E2E).

## Matriz de casos

### 1. Dinheiro (a parte que não pode errar)

| Caso | Onde | Coberto |
|---|---|---|
| Base do período + limpeza, sem FDS | `src/utils/pricing.test.ts` | sim |
| Ajuste de fim de semana (+20%, só sobre a base) | idem | sim |
| Add-ons por quantidade | idem | sim |
| Multi-dia: base por dia, limpeza uma vez | idem | sim |
| Dia inteiro começando na véspera (`startsPreviousEvening`) | idem | sim |
| Comissão de 12% **não** somada ao cliente | idem | sim |
| Arredondamento da comissão a reais inteiros (casos .5, .48, .60) | idem | sim |
| Paridade do arredondamento front (`Math.round`) × banco (`round`) | idem | sim |
| Taxa configurada em `/admin/taxa` passa a valer no cálculo | idem | sim |
| `setPlatformFeeRate` rejeita NaN/negativo/≥1 (ex.: `12` em vez de `0.12`) | `src/utils/platformFee.test.ts` | sim |
| Reembolso 100% / 50% / 0% por política e antecedência | `src/utils/cancellation.test.ts` | sim |
| Reembolso arredondado a reais | idem | sim |
| Comissão enviada ao Mercado Pago (`application_fee`) | — | **não** (exige sandbox MP) |

### 2. Cadastro e identidade

| Caso | Onde | Coberto |
|---|---|---|
| CPF válido/inválido/repetido/tamanho errado | `src/utils/format.test.ts` | sim |
| CNPJ válido/inválido | idem | sim |
| Máscaras (CPF/telefone/CEP/CNPJ) | idem | sim |
| Schemas de cadastro/login/completar perfil | `src/schemas/auth.test.ts` | sim |
| Cadastro não permite `role: 'ADMIN'` | idem | sim |
| CPF duplicado é recusado no cadastro | `src/services/mock/bookingFlow.test.ts` | sim (mock) |
| CPF duplicado no **update de perfil** | — | **não** — furo real, ver achados |
| Conta nova nasce sem e-mail confirmado | `src/services/mock/bookingFlow.test.ts` | sim |

### 3. Autorização (guards + RLS)

| Caso | Onde | Coberto |
|---|---|---|
| Matriz anônimo/incomplete/CLIENT/HOST/BOTH/ADMIN × rotas | `src/routes/guards.test.tsx` | sim |
| `needsProfile` tem precedência sobre login | idem | sim |
| ADMIN puro não é host (é mandado a `/seja-anfitriao`) | idem | sim |
| Anônimo em rota protegida vai para `/entrar` (no browser) | `e2e/auth-guards.spec.ts` | sim |
| Cliente/anfitrião não entram em `/admin/*` | idem | sim |
| SELECT anônimo em tabelas privadas devolve 0 linhas | `scripts/audit-rls.mjs` | sim |
| INSERT/UPDATE anônimo recusado (inclui a taxa) | idem | sim |
| Edge functions sensíveis sem token → 401 | idem | sim |
| Escalonamento `role='ADMIN'` por usuário logado | — | **não** (exige sessão de teste) |
| IDOR em `/contrato/:id`, `/confirmacao/:id`, `/pagar/:token` | — | **não** (exige 2 contas de teste) |

### 4. Páginas e fluxos

| Caso | Onde | Coberto |
|---|---|---|
| 10 rotas públicas carregam sem erro de console | `e2e/public-pages.spec.ts` | sim |
| Sem rolagem horizontal (desktop e mobile) | idem | sim |
| Um único `<h1>` por página | idem | sim, com exceção conhecida de `/buscar` |
| Título + meta description | idem | sim |
| Busca lista, filtra por cidade e abre o detalhe | `e2e/search-and-detail.spec.ts` | sim |
| Busca sem resultado mostra estado vazio | idem | sim |
| Detalhe → data → convidados → checkout | `e2e/booking-flow.spec.ts` | sim |
| Comissão não aparece para o cliente no checkout | idem | sim |
| 8 páginas do painel do anfitrião abrem sem erro | `e2e/panels.spec.ts` | sim |
| 6 páginas do painel do desenvolvedor abrem sem erro | idem | sim |
| Pagamento com cartão (MP Bricks) | — | **não** (cobrança real) |
| Assinatura de contrato e PDF | — | **não** |
| Chat em tempo real (Realtime) | — | **não** |

### 5. Produção (auditoria periódica)

`node scripts/audit-site.mjs https://www.gfespaco.com.br` reporta, por rota e por
viewport: status HTTP, tempo de carga, erros de console, requisições falhas, respostas
≥400, rolagem horizontal, imagens quebradas/sem alt, inputs sem label, botões sem nome
acessível, `h1`, title/description/og.

Cabeçalhos de segurança (conferir com `curl -I`): CSP, HSTS, X-Frame-Options,
X-Content-Type-Options, Referrer-Policy, Permissions-Policy — definidos em
`client/vercel.json`.

## Estado atual da suíte (2026-07-27)

- `npm test`: **112 testes, 8 arquivos — todos passando**.
- `npm run e2e`: **70 testes (35 × desktop/mobile) — todos passando** (rodada completa
  verificada em 2026-07-27, 6,6 min).
- `npm run build` e `npm run lint`: sem erros (restam avisos pré-existentes de
  `react-hooks/exhaustive-deps` em `PriceCalculator.tsx`).
- `node scripts/audit-rls.mjs`: nenhum vazamento — nenhuma tabela privada legível pelo
  anônimo, escrita anônima recusada, edge functions sensíveis respondendo 401.

## Achados em aberto (auditoria de 2026-07-27)

Ordem de severidade. Nada aqui foi corrigido sem aprovação, exceto onde indicado.

1. ~~**`/buscar` não tem `<h1>`**~~ — **corrigido**: `<h1 className="sr-only">` contextual
   (usa a cidade filtrada quando há uma) em `pages/Search.tsx`. A lista de exceção do
   teste foi removida, então a rota agora é coberta como as outras.
2. ~~**3 inputs sem label acessível em `/buscar`**~~ — **corrigido**: `aria-label` nos
   campos de preço mínimo, preço máximo e capacidade mínima (`pages/Search.tsx`). Os de
   nome e cidade já tinham.
3. ~~**Vídeo do hero 404**~~ — **falso positivo, descartado.** O arquivo está no git e
   responde `200` com 4.547.301 bytes em produção. O `ERR_ABORTED` que aparecia era o
   Chrome cancelando requisições de mídia (comportamento normal de `<video>` com
   requisições por range). O `audit-site.mjs` passou a classificar isso separadamente.
4. **CPF duplicado passa pelo update de perfil** — `document_taken` só é chamado no
   cadastro e em completar-perfil (`services/supabase/index.ts`), não em
   `auth.updateProfile`. O índice único da migration `0042` também não pega os CPFs
   "grandfathered".
5. **Base da comissão divergente** — reservas normais calculam 12% sobre o *subtotal*;
   link de pagamento calcula sobre o *total_price* (`mp-pay-link`, `mp-webhook`,
   migration `0023`). Hoje coincide porque `total = subtotal`, mas é frágil.
6. **Fallback silencioso de 5%** — todos os pontos usam
   `coalesce(service_fee_rate, 0.05)`; se a linha `site_settings id=1` desaparecer, a
   comissão cai para 5% sem nenhum alarme.
7. ~~**Texto errado em `/admin/taxa`**~~ — **corrigido**: o aviso agora diz que a taxa é
   comissão descontada do repasse ao anfitrião (não somada ao cliente) e menciona o
   arredondamento a reais inteiros.
8. **`Access-Control-Allow-Origin: *`** no HTML servido pela Vercel — desnecessário
   para uma SPA sem API própria.
9. **Bundle principal de 689 kB** (206 kB gzip) — acima do limite de aviso do Vite;
   `Dashboard` (366 kB) e `jspdf` (400 kB) são os maiores pedaços.
10. **`npm audit`: 3 vulnerabilidades altas** — `postcss`, `react-router`,
    `react-router-dom`.
11. **Rota 404 responde HTTP 200** (rewrite de SPA) com o mesmo title/description da
    home — aceitável para SPA, mas ruim para indexação.
12. **Corrigido durante a auditoria:** `lib/supabase.ts` usava `??` em vez de `||`, então
    uma variável de ambiente declarada mas vazia derrubava o app inteiro com
    "supabaseUrl is required" (tela branca).

## Lacunas assumidas

- Nada que gere cobrança real no Mercado Pago é testado automaticamente. Split e
  `application_fee` continuam verificáveis só em sandbox/manual.
- Não há CI. Enquanto não houver, `npm run build && npm test && npm run e2e` antes de
  cada deploy é o mínimo.
- Os E2E rodam contra a camada **mock**; divergências de comportamento entre
  `services/mock` e `services/supabase` só são pegas pelo teste de paridade
  (assinaturas) — não pelo comportamento.
