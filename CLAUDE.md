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
npm run lint         # oxlint
npm test             # vitest (unitários + fluxo de reserva no mock)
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
- **Boas-vindas ao anfitrião**: as N primeiras reservas de cada anfitrião (padrão 5, sem prazo —
  `welcome_months` 0; com prazo, conta do primeiro anúncio; config em `site_settings`, tela `/admin/taxa`) saem sem taxa. A decisão é do
  BANCO (migration 0048: `compute_booking_total` / `generate_payment_link` gravam `bookings.fee_waived`
  e zeram `serviceFee`); Edge Functions de pagamento respeitam `fee_waived`. `utils/welcome.ts` espelha a
  regra para o mock e o painel (`WelcomeOfferBanner`).
- **Lógica de preço**: `utils/pricing.ts` (período + ajuste FDS +20% + limpeza + taxa de
  serviço 5%). Reutilize `computePriceBreakdown` — não recalcule à mão.

## Convenções e armadilhas

- **`verbatimModuleSyntax` está ligado**: importe tipos com `import type { … }` (ou
  `import { x, type Y }`). Importar um tipo como valor quebra o build.
- **`noUnusedLocals`/`noUnusedParameters` ligados**: nada de imports/variáveis sem uso. Use
  `void x` para parâmetros intencionalmente ignorados.
- **lucide-react removeu os brand icons** (Instagram/Facebook/LinkedIn): há SVGs inline em
  `components/shared/BrandIcons.tsx` (inclui o G do Google). Para ícones por nome use `components/shared/LucideIcon.tsx`, que mantém um
  **registro explícito** — adicione o ícone ao registro (não use `import *`, que incha o bundle).
- **Tailwind v3** com tokens em `tailwind.config.ts` (fonte única das cores — não há CSS vars).
  Identidade **"Caramelo"**: `accent` (#9E5C26) = cor de AÇÃO (CTA, links, seleção, texto branco
  por cima); `primary` = marrom da marca (superfícies escuras, footer, bolha do chat); `gold` =
  dourado do logo, só decorativo (estrelas). Também `surface`/`surface-alt`, `content`/`content-muted`,
  `line`/`line-strong`, `success|warning|error` (+ `-soft` para fundos), `accent-soft`/`accent-strong`.
  Radius: `badge` (pílula), `input` (12px), `card` (16px), `modal` (24px). Escala de texto fixa
  (sem `text-[Npx]`). Motion: `duration-fast|base|slow`, `ease-soft` (ease-out forte).
  Gráficos (Recharts) usam `lib/chartColors.ts`, que espelha os tokens.
- **Design system anti-IA** (regras duras): botões com **cor sólida** (sem gradiente) e em
  pílula, sombra só em hover/camada flutuante, sem animação de entrada por elemento (só em
  interação: hover, press, abrir modal/sheet/menu), `MotionConfig reducedMotion="user"`,
  mobile-first. Títulos em `font-display` (**Bricolage Grotesque**), corpo em `font-sans` (**Figtree**).
  Exceção pedida pelo usuário: a **abertura da marca** no hero da Home (`components/brand/AnimatedLogo`)
  e o **vídeo de fundo** (`BackgroundVideo`, também no painel do login, com 50% de opacidade).
- **Marca**: logo em vetor (`components/brand/BrandMark` = arco + luz; `layout/Logo` = símbolo +
  "GFespaço" + subtítulo opcional "espaços para eventos"). `public/logo.png` antigo só segue para
  e-mails; favicons em `public/` foram gerados a partir do `BrandMark`.
- **Primitivos** (`components/ui`, exporte tudo pelo `index.ts`): `Button`/`LinkButton` (nunca
  `<Link><Button/></Link>`), `Card`, `PageHeader` (título de toda página), `SummaryRow`,
  `StatCard`, `Alert`, `ErrorState`, `ConfirmDialog` (nunca `window.confirm/alert`), `Menu`
  (Radix dropdown), `Modal`/`Sheet` (Radix Dialog: foco preso, Esc), `Tabs` (setas), `Stepper`,
  `toast` (sonner — use para "salvo"/"copiado"/erros de ação, não flags com setTimeout).
  Resumo de preço de reserva: `components/shared/PriceSummary`.
- **Dados assíncronos**: todo `useAsync` de página deve tratar `error` com
  `<ErrorState onRetry={reload} />` — sem isso, falha de rede vira "não encontrado".
  Há um `ErrorBoundary` global em `App.tsx`.
- **Layouts**: `RootLayout` (Navbar única + Footer + `BottomTabBar` mobile, que muda conforme
  visitante/cliente/anfitrião) e `DashboardShell` (casca de `HostLayout`/`AdminLayout`: só
  passam a lista de itens). Busca: filtros vivem na URL (`utils/searchParams.ts`).
  Raio (`raio` na URL): distância entre MUNICÍPIOS (`utils/geo.ts` + `data/municipios.json`, base IBGE
  kelvins/municipios-brasileiros, MIT, carregada sob demanda) — não usa lat/lng do espaço, que o cadastro não preenche.
- **Central de ajuda** (`/ajuda`, `pages/HelpCenter.tsx`): FAQ pública (alugar, anunciar, pagamentos, conta)
  com busca e contato do site; taxa e oferta de boas-vindas vêm de `getPlatformSettings`. Mudou uma regra
  (cancelamento, parcelas, taxa)? Atualize as respostas ali. Links de "Anunciar" usam `useAuth().listSpacePath`
  (anfitrião vai ao painel).
- **Ajuda (i)**: textos em `src/content/pageHelp.ts` (por rota), prints em `public/help/<id>-<n>.webp`.
  Mudou uma tela? Rode o site em mock na porta 5174 e `node scripts/capture-help.mjs` +
  `python scripts/help-to-webp.py` (pasta `client/`; `ONLY=id1,id2` recaptura só algumas).
- **App instalável (PWA)**: `public/site.webmanifest` + `public/sw.js` (rede primeiro; só cacheia a
  página inicial e `/assets/*` — troque `VERSION` ao mudar a lógica). Estado/registro em
  `stores/installStore.ts` (`setupInstallApp()` no `main.tsx`; SW só em produção). Botão "Baixar o app"
  no Footer e no menu da conta; sem diálogo nativo (iPhone/Firefox) abre `InstallAppDialog`.
  Aberto pelo ícone (standalone) entra em "modo app": classe `html.app-standalone` (CSS em
  `index.css`) + viewport sem zoom e bloqueio de pinça no iOS. No navegador o zoom segue liberado.
- **Deploy**: Cloudflare Workers Static Assets (`client/wrangler.jsonc` + `public/_headers`);
  passo a passo em `docs/DEPLOY-CLOUDFLARE.md`. Variáveis `VITE_*` são de BUILD.
- **Imagens**: use `<Img>` (`components/ui/Img.tsx`), que tem fallback para picsum quando a
  URL do Unsplash falha. Evita imagem quebrada em demo.
- **Alias `@/`** → `client/src/`.

## Como adicionar uma página

1. Crie `src/pages/MinhaPagina.tsx` com `export default`.
2. Consuma dados via `api` + `useAsync` (loading/error prontos).
3. Registre a rota em `App.tsx` (lazy import + `<Route>` no grupo correto).
4. `npm run build` para validar.

## Verificação

Valide com `npm run build` (tipos), `npm test` (vitest) e navegação manual via `npm run dev`
(para testar sem Supabase: `VITE_USE_SUPABASE=false npx vite`; no mock qualquer senha entra com
os e-mails do seed). Obs.: `guards.test.tsx › sessão sem perfil…` já falhava antes do redesign.
Fluxo crítico: home → buscar → detalhe → (login) → checkout → confirmação →
contrato. Painel do anfitrião exige login como `roberto.lima@email.com`.
