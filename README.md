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

## Próximos passos (Fase 4+)

- ✅ **Persistência de espaços/fotos** (Fase 3): `SpaceEditor` grava via
  `api.spaces.create/update` e faz upload real no bucket `space-photos` (Supabase Storage);
  no mock usa object URLs locais.
- **Pagamento (Mercado Pago split)**: a UI do anfitrião (`/anfitriao/configuracoes`) já tem
  os campos de conexão; falta o backend criar o pagamento com `marketplace_fee` (conta
  principal sua + repasse ao anfitrião). Requer credenciais da aplicação MP (server-side).
- **E-mail transacional**: permanece em stub até definição de SMTP/provedor.

O vídeo do hero está em `client/public/videos/hero-espacoai.mp4`.
