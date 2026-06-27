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

## Roadmap

- **Fase 2 — Supabase**: schema SQL + RLS por papel, Storage para fotos, Auth, Realtime no
  chat; substituir a impl mock por uma impl Supabase atrás da mesma interface.
- Pagamento e e-mail permanecem em stub até a definição do gateway/SMTP.

O vídeo do hero está em `client/public/videos/hero-espacoai.mp4`.
