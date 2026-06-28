# EspaçoAI

Marketplace brasileiro de aluguel de **espaços para eventos** (casamentos, corporativo,
aniversários, formaturas, workshops, ensaios e mais) — um "Airbnb" especializado, com
anfitriões que anunciam seus locais e clientes que buscam, reservam e pagam online, com
contrato digital gerado automaticamente.

Este repositório contém o **frontend** (Fase 1), construído com dados mock e uma camada de
serviços agnóstica, pronto para ser conectado ao Supabase (Fase 2).

---

## Stack

- **React 18 + TypeScript** (Vite)
- **TailwindCSS 3** — design system customizado (paleta quente/terrosa, fontes Outfit + Inter, anti-genérico)
- **React Router v6** — roteamento SPA com lazy loading
- **Zustand** — estado global (auth, rascunho de reserva)
- **React Hook Form + Zod** — formulários e validação
- **Framer Motion** — animações sutis (modais, sheets, transições)
- **date-fns**, **lucide-react** (ícones), **Swiper** (galerias), **Recharts** (gráficos)

> Backend/dados: na **Fase 2** entra o **Supabase** (Auth + Postgres com RLS + Storage +
> Realtime). Hoje tudo roda 100% local com dados mock — sem chaves de API.

---

## Como rodar

```bash
cd client
npm install
cp .env.example .env      # opcional — os padrões já funcionam
npm run dev               # http://localhost:5173
```

Build de produção e checagem de tipos:

```bash
npm run build             # tsc -b && vite build
npm run preview
```

### Logins de demonstração

A autenticação é simulada — **qualquer senha** funciona. Use um e-mail existente para
assumir um perfil:

| Perfil               | E-mail                      | Acesso                          |
| -------------------- | --------------------------- | ------------------------------- |
| Cliente              | `maria.silva@email.com`     | Busca, reservas, mensagens      |
| Cliente              | `ana.santos@email.com`      | idem                            |
| **Anfitrião** (BOTH) | `roberto.lima@email.com`    | + Painel do anfitrião completo  |

Para ver o **painel do anfitrião** (`/anfitriao/painel`), entre como `roberto.lima@email.com`.

---

## Estrutura

```
client/src/
├── components/
│   ├── ui/         # Botões, inputs, modal, sheet, badge, skeleton… (primitivos)
│   ├── layout/     # Navbar, BottomTabBar, Footer, RootLayout, HostLayout, AuthLayout
│   ├── cards/      # SpaceCard, BookingCard, ReviewCard
│   └── shared/     # Calendar, PriceCalculator, ChatBubble, GalleryLightbox, ContractDocument…
├── pages/          # Uma página por rota (+ pages/host para o painel)
├── hooks/          # useAuth, useSpaceSearch, useChat, useAsync, useContractBundle
├── services/       # Camada agnóstica: api.ts (interfaces) + mock/ (impl atual)
├── stores/         # authStore, bookingStore (Zustand)
├── data/           # mock.ts — seed realista (6 espaços, usuários, reservas, reviews…)
├── schemas/        # Schemas Zod (auth)
├── types/          # Modelo de domínio (zero `any`)
└── utils/          # cn, format (BRL/datas/máscaras), pricing, constants
```

### Páginas implementadas

Home (hero em **vídeo**), Busca (filtros + ordenação), Detalhe do espaço (galeria,
calendário, calculadora de preço, mapa, reviews), Login, Cadastro (2 etapas), Esqueci a
senha, Checkout, Confirmação, Contrato (com assinatura digital e CSS de impressão), Perfil
(reservas/favoritos/dados/segurança), Mensagens (chat), Perfil público do anfitrião,
Seja Anfitrião (landing + onboarding), e o **Painel do anfitrião**: Painel (KPIs + gráfico),
Calendário (bloqueio por arraste), Financeiro, Meus Espaços, Editor de espaço (wizard 5
etapas), Contratos, Modelo de Contrato (preview ao vivo) e Configurações.

---

## Camada de serviços (importante)

Todas as páginas consomem `api` de `@/services`. Hoje `api` é a implementação **mock**
(`services/mock/`), que opera sobre dados in-memory com latência simulada e persiste a
sessão no `localStorage`. A interface (`services/api.ts`) é a fronteira: na Fase 2, basta
fornecer uma implementação Supabase e alternar via `VITE_USE_SUPABASE=true` — **nenhuma
página precisa mudar**.

---

## Fase 2 — Supabase (Auth + Postgres/RLS + Storage + Realtime)

A integração já está implementada atrás do flag `VITE_USE_SUPABASE`. Os artefatos de
backend ficam em `supabase/`:

- `supabase/migrations/0001_schema.sql` — todas as tabelas (enums via CHECK).
- `supabase/migrations/0002_policies.sql` — RLS por papel, bucket de Storage e Realtime.
- `supabase/seed.sql` — usuários de auth (senha `senha123`), perfis e espaços iniciais.

### Como ativar

1. Crie um projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, rode em ordem: `0001_schema.sql`, `0002_policies.sql`, depois
   `seed.sql`. (Ou, com a Supabase CLI: `supabase link` + `supabase db push` + `supabase db
   reset` para aplicar o seed.)
3. Em **Authentication → Providers → Email**, desative "Confirm email" para que o cadastro
   já entre logado (ou confirme os e-mails manualmente).
4. Em `client/.env`:
   ```
   VITE_USE_SUPABASE=true
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-anon-key
   ```
5. `npm run dev`. Logins do seed: `maria.silva@email.com` / `roberto.lima@email.com`
   (senha `senha123`).

A troca é transparente: `services/index.ts` seleciona `supabaseApi` (em `services/supabase/`)
em vez de `mockApi`, ambos implementando a mesma interface `Api`. O chat passa a usar
**Supabase Realtime** (via `api.messages.subscribe`).

## Mercado Pago — split de pagamento (Fase 4)

Modelo marketplace: sua conta é a principal; o anfitrião conecta a conta dele por OAuth; ao
pagar, o MP credita o aluguel na conta do anfitrião e repassa a sua taxa (`marketplace_fee`)
automaticamente. Implementado via **Edge Functions** (Deno) em `supabase/functions/`:

- `mp-oauth` — callback do OAuth: troca o `code` pelos tokens do vendedor e os guarda em
  `mp_credentials` (tabela protegida, sem RLS pública).
- `mp-create-preference` — cria a preferência (Checkout Pro) com `marketplace_fee`, usando o
  token do anfitrião; retorna o `init_point`.
- `mp-webhook` — recebe a notificação de pagamento, confirma a reserva e registra a transação.

No frontend: `/anfitriao/configuracoes` conecta a conta (OAuth real) e o checkout redireciona
para o MP quando configurado (senão segue no fluxo demo).

### Setup

1. Crie uma aplicação em [Mercado Pago Developers](https://www.mercadopago.com.br/developers)
   → anote **Client ID**, **Client Secret** e o **Access Token** da aplicação.
2. Rode a migration `supabase/migrations/0003_mercadopago.sql`.
3. Deploy das functions (oauth/webhook são chamadas externamente, sem JWT):
   ```
   supabase functions deploy mp-create-preference
   supabase functions deploy mp-oauth   --no-verify-jwt
   supabase functions deploy mp-webhook --no-verify-jwt
   ```
4. Defina os secrets (SUPABASE_URL/ANON/SERVICE_ROLE são injetados automaticamente):
   ```
   supabase secrets set \
     MP_CLIENT_ID=... MP_CLIENT_SECRET=... MP_ACCESS_TOKEN=... \
     MP_REDIRECT_URI=https://SEU-REF.supabase.co/functions/v1/mp-oauth \
     MP_WEBHOOK_URL=https://SEU-REF.supabase.co/functions/v1/mp-webhook \
     APP_URL=http://localhost:5173
   ```
5. No painel da aplicação MP, configure a **Redirect URI** (= `MP_REDIRECT_URI`) e a
   **URL de notificações/webhook** (= `MP_WEBHOOK_URL`).
6. Em `client/.env`: `VITE_MP_CLIENT_ID=<seu client id>` e reinicie o dev server.

Sem `VITE_MP_CLIENT_ID`, a tela de configurações usa um modo demo (conexão simulada) e o
checkout segue direto para a confirmação.

> Produção: valide a assinatura (`x-signature`) no `mp-webhook` e assine/valide o `state` do
> OAuth. Em homologação, use credenciais de **teste** do MP.

## E-mail transacional (Fase 5)

Confirmação de reserva por e-mail via **Resend** + Edge Function. A função `notify` é chamada
pelo app após a reserva (fluxo sem Mercado Pago); no fluxo com MP, o `mp-webhook` envia o
e-mail quando o pagamento é aprovado. Template em `supabase/functions/_shared/email.ts`.

### Setup

1. Crie uma conta em [resend.com](https://resend.com) e gere uma **API key**. (Em teste, dá
   para enviar de `onboarding@resend.dev` para o seu próprio e-mail; em produção, verifique um
   domínio.)
2. Deploy: `supabase functions deploy notify` (e redeploy do `mp-webhook`).
3. Secrets:
   ```
   supabase secrets set RESEND_API_KEY=re_... EMAIL_FROM="EspaçoAI <reservas@seudominio.com>"
   ```

No modo mock (ou sem `VITE_USE_SUPABASE`), o envio é um no-op — nada é disparado.

## Próximos passos

- Endurecer o webhook (validação de assinatura `x-signature`) e tornar a reserva `PENDING`
  até o pagamento aprovado (hoje é criada como `CONFIRMED` para o fluxo demo).
- Outros e-mails (contrato assinado, lembrete de evento) seguem o mesmo padrão em `notify`.

O vídeo do hero está em `client/public/videos/hero-espacoai.mp4`.
