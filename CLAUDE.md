# CLAUDE.md — Guia para agentes neste repositório

Contexto operacional para futuras sessões trabalhando no **EspaçoAI** (marketplace de
espaços para eventos). Leia antes de editar.

## O que é

Frontend React+TS (pasta `client/`) de um marketplace estilo Airbnb para espaços de eventos.
Fase atual: **frontend com dados mock**. Backend planejado: **Supabase** (Auth + Postgres/RLS
+ Storage + Realtime) — ainda não implementado.

Os arquivos HTML na raiz (`Plataforma Espacos *.dc.html`, `support.js`) são o **protótipo de
referência** — não fazem parte do app e não devem ser editados nem importados.

## Comandos

```bash
cd client
npm run dev          # dev server (Vite)
npm run build        # tsc -b && vite build — use para validar tipos + bundle
npm run lint         # ESLint/oxlint
```

Sempre rode `npm run build` após mudanças significativas: ele faz a checagem de tipos
completa, que é o principal portão de qualidade aqui.

## Arquitetura (pontos-chave)

- **Camada de serviços agnóstica** é o conceito central. Páginas/hooks importam `api` de
  `@/services` e nunca acessam mock nem Supabase diretamente. `services/api.ts` define as
  interfaces; há DUAS implementações: `services/mock/` (in-memory, padrão) e
  `services/supabase/` (real). `services/index.ts` escolhe via `VITE_USE_SUPABASE`. **Não**
  vaze Supabase para dentro das páginas/hooks — se faltar um dado, adicione um método à
  interface `Api` e implemente nos DOIS lados.
- **Supabase**: schema/RLS/seed em `supabase/` (raiz). Cliente em `lib/supabase.ts`. A impl
  mapeia linhas snake_case → domínio camelCase em `services/supabase/mappers.ts` (tipos de
  linha em `rows.ts`). O cliente é **destipado** (sem `Database` gerado), então as queries
  retornam `any` e são convertidas com `as <Row>` nos mappers — ao mexer, mantenha o cast e
  o mapper alinhados ao SQL. Chat usa Realtime via `api.messages.subscribe`.
- **Tipos de domínio** ficam em `src/types/index.ts` (fonte da verdade; espelha o schema
  Supabase futuro). Proibido `any`.
- **Dados mock**: `src/data/mock.ts`. Para adicionar/editar espaços, reservas, etc., edite ali.
- **Estado global**: `stores/authStore.ts` (sessão/usuário) e `stores/bookingStore.ts`
  (rascunho de reserva entre Detalhe → Checkout → Confirmação).
- **Rotas**: `src/App.tsx` (lazy + grupos `GuestRoute` / `ProtectedRoute`). Guards em
  `src/routes/guards.tsx`. Painel do anfitrião usa `HostLayout`; demais usam `RootLayout`.
- **Lógica de preço**: `utils/pricing.ts` (período + ajuste FDS +20% + limpeza + taxa de
  serviço 5%). Reutilize `computePriceBreakdown` — não recalcule à mão.

## Convenções e armadilhas

- **`verbatimModuleSyntax` está ligado**: importe tipos com `import type { … }` (ou
  `import { x, type Y }`). Importar um tipo como valor quebra o build.
- **`noUnusedLocals`/`noUnusedParameters` ligados**: nada de imports/variáveis sem uso. Use
  `void x` para parâmetros intencionalmente ignorados.
- **lucide-react removeu os brand icons** (Instagram/Facebook/LinkedIn): há SVGs inline no
  `Footer.tsx`. Para ícones por nome use `components/shared/LucideIcon.tsx`, que mantém um
  **registro explícito** — adicione o ícone ao registro (não use `import *`, que incha o bundle).
- **Tailwind v3** com tokens em `tailwind.config.ts`. Cores: `primary`, `accent`, `surface`,
  `content`/`content-muted`, `line`, `success`, `error`. Texto do corpo é `text-content`
  (não `text-text`). Radius: `badge`/`input` (4px), `card` (8px), `modal` (16px).
- **Design system anti-IA** (regras duras): botões com **cor sólida** (sem gradiente),
  sombra só em hover/modal, sem animação de entrada por elemento, mobile-first. Títulos em
  `font-display` (**Outfit** — casual/moderna), corpo em `font-sans` (Inter).
- **Imagens**: use `<Img>` (`components/ui/Img.tsx`), que tem fallback para picsum quando a
  URL do Unsplash falha. Evita imagem quebrada em demo.
- **Alias `@/`** → `client/src/`.

## Como adicionar uma página

1. Crie `src/pages/MinhaPagina.tsx` com `export default`.
2. Consuma dados via `api` + `useAsync` (loading/error prontos).
3. Registre a rota em `App.tsx` (lazy import + `<Route>` no grupo correto).
4. `npm run build` para validar.

## Verificação

Não há suíte de testes. Valide com `npm run build` (tipos) e navegação manual via
`npm run dev`. Fluxo crítico: home → buscar → detalhe → (login) → checkout → confirmação →
contrato. Painel do anfitrião exige login como `roberto.lima@email.com`.
