# Auditoria de Segurança — EspaçoAI

Revisão focada em vazamento de dados pessoais (LGPD), integridade do pagamento e
superfície de ataque. Itens corrigidos na migration `0004_security.sql` e nas Edge
Functions/serviços. Aplique a migration `0004` no Supabase e faça o redeploy das functions.

## Corrigido

### 🔴 Crítico — Vazamento de dados pessoais (LGPD)
- **`profiles` legível por qualquer um** (`select using(true)`) expunha **CPF, telefone e
  e-mail de todos os usuários** a quem tivesse a anon key (que é pública).
  **Correção:** leitura restrita ao próprio registro (`id = auth.uid()`); nomes/avatares para
  exibição pública via view `public_profiles` (só `id, name, avatar, city, state`).
- **`host_profiles` legível por qualquer um** expunha **CPF/CNPJ e dados bancários**
  (`bank_info`) dos anfitriões. **Correção:** leitura restrita ao dono; exibição pública via
  view `public_host_profiles` (bio/estatísticas, sem documentos/banco/e-mail).
- O serviço Supabase passou a ler outros usuários/anfitriões pelas **views seguras**
  (`users.getById`, `host.profile`); o perfil próprio continua na tabela completa.

### 🔴 Crítico — Adulteração de preço
- A reserva era inserida **direto do cliente** com `total_price`/`breakdown` controlados por
  ele → dava para pagar **R$ 1**. **Correção:** trigger `compute_booking_total` recalcula
  preço e breakdown **no servidor** (preço do período + FDS + limpeza + comissão 5%),
  ignorando o que o cliente envia.

### 🔴 Crítico — Dados do contrato sem expor perfis
- O documento do contrato lia CPF do anfitrião/cliente de tabelas agora trancadas. **Correção:**
  as partes (nome/documento) são **fotografadas no contrato** por trigger com privilégio
  elevado (`fill_contract_parties`); o documento usa esse snapshot, visível só às partes
  (RLS `owns_booking`).

### 🟠 Alto — Pagamento / OAuth
- **Webhook sem validação** permitia forjar notificações. **Correção:** `mp-webhook` valida a
  assinatura `x-signature` (HMAC) quando `MP_WEBHOOK_SECRET` está definido.
- **`state` do OAuth = hostId sem assinatura** permitia **sequestro de repasses** (salvar os
  tokens do atacante sob outro anfitrião). **Correção:** `state` assinado (HMAC) gerado pela
  function `mp-oauth-start` (exige login) e **verificado** no callback `mp-oauth`.
- **Funções sem checar dono** (`notify`, `mp-create-preference`) podiam ser chamadas para
  reservas de terceiros. **Correção:** exigem que o solicitante seja o cliente da reserva
  (e, no `notify`, também o anfitrião).

### 🟡 Médio
- **Reviews** podiam ser criadas para qualquer espaço. **Correção:** só com reserva
  `CONFIRMED`/`COMPLETED` do próprio usuário naquele espaço.
- **Storage** permitia qualquer autenticado gravar em qualquer caminho. **Correção:** cada
  usuário só grava/edita/apaga na **própria pasta** (`<uid>/...`); leitura segue pública.
- **`mp_credentials`** (tokens do vendedor): tabela com RLS habilitado e **sem policies** →
  acessível apenas pela service role (Edge Functions). ✔️

## Boas práticas já adotadas
- Segredos (client_secret, access_token, service_role) ficam só em **secrets das Edge
  Functions** — nunca no frontend. No front só vão a anon key e o `client_id` do MP (públicos).
- `.env` no `.gitignore`. RLS por papel em todas as tabelas de dados.

## Recomendações / pendências
- **Reserva `PENDING` até o pagamento aprovado** (hoje cria `CONFIRMED` no fluxo demo); o
  `mp-webhook` deve ser a única fonte de verdade do status pago.
- **Confirmar o vendedor no `mp-create-preference`** também checando que o anfitrião do espaço
  está conectado ao MP (já retorna 409 se faltar token).
- **Rotacionar/expirar tokens MP** usando `refresh_token` (guardado) quando `expires_at` passar.
- **Rate limiting** nas funções públicas (`mp-webhook`, `mp-oauth`) e em login/cadastro.
- **`contract_templates`** tem leitura pública (cláusulas/depósito) — não é dado pessoal, mas
  considere restringir às partes se preferir.
- **CORS `*`** nas funções: aceitável (as sensíveis exigem JWT); restrinja a origem se desejar.
- **LGPD operacional:** endpoint de exclusão/portabilidade de dados, política de retenção e
  consentimento explícito registrado (o aceite de termos no cadastro já existe na UI).

## Fase 13 — endurecimento adicional (migration `0013_security_hardening.sql`)

Segunda rodada de auditoria (OWASP Top 10 / API Top 10 / ASVS). Fecha falhas de
**controle de acesso** e **integridade** que sobraram, além de headers de segurança.

### 🔴 Crítico — Escalonamento de privilégio a ADMIN (Broken Access Control)
- `profiles_update_self` tinha só `USING` e **sem `WITH CHECK`** → um usuário logado podia
  `UPDATE profiles SET role='ADMIN'` no próprio registro e virar admin (a função `is_admin()`
  só olha `profiles.role`), ganhando acesso ao painel `/admin` (contato e **taxa de serviço**).
  Também dava para forjar `is_verified=true`.
  **Correção:** policy recriada com `WITH CHECK` + trigger `guard_profile_update` que congela
  `role`/`is_verified` para quem não é admin nem service_role.

### 🔴 Crítico — Adulteração de reserva via UPDATE (preço/status/pagamento)
- O trigger de preço só rodava no **INSERT** e `bookings_update` não tinha `WITH CHECK`.
  O cliente inseria uma reserva válida e depois dava `UPDATE` em `total_price=0,01`,
  `breakdown.serviceFee=0` (zerava a comissão), `status='CONFIRMED'` (reserva confirmada **sem
  pagar**) ou `is_paid=true`. O `mp-create-preference` então cobrava o valor adulterado.
  **Correção:** trigger `guard_booking_update` congela `total_price`/`breakdown`/`client_id`/
  `space_id`/`is_paid` e só deixa o cliente ir para `CANCELLED`; a confirmação é exclusiva do
  webhook (service_role). Defesa em profundidade no `mp-create-preference`: recusa reserva
  não-`PENDING`, já paga ou manual.

### 🟠 Alto — Webhook de pagamento (fail-open + replay)
- `mp-webhook` **aceitava qualquer POST** quando `MP_WEBHOOK_SECRET` não estava setado
  (fail-open) e não tinha idempotência (replay duplicava transações).
  **Correção:** **fail-closed** (rejeita sem segredo; override só via
  `MP_WEBHOOK_ALLOW_UNSIGNED=true` em dev) + checagem de idempotência (não reprocessa reserva
  já `CONFIRMED` ou com transação existente).

### 🟠 Alto — Headers de segurança ausentes
- `client/vercel.json` não enviava nenhum header. **Correção:** CSP, HSTS, `X-Frame-Options:
  DENY` (anti-clickjacking), `X-Content-Type-Options: nosniff`, `Referrer-Policy` e
  `Permissions-Policy`. A CSP libera só o necessário (Supabase REST/Realtime, Google Fonts,
  iframe do OpenStreetMap, imagens `https:`).

### 🟡 Médio
- **Assinatura de contrato forjável:** qualquer parte podia carimbar a assinatura da outra.
  **Correção:** trigger `guard_contract_update` — cada parte só assina o próprio lado;
  `status='SIGNED'` só com as duas assinaturas.
- **Transações falsas:** anfitrião podia inserir lançamentos para si (`tx_insert`).
  **Correção:** policy de INSERT removida — só a service_role (webhook) grava.
- **`/pagar/:token` (exposição/feature quebrada):** rota pública lia `bookings` sob RLS que
  bloqueava anon. **Correção:** RPC `get_booking_by_payment_token` (security definer) devolve
  só os campos da tela (sem CPF/telefone/e-mail) e `pay_booking_by_token` marca como pago.

### ℹ️ Ajustes
- Taxa de serviço unificada: o trigger passa a ler `site_settings.service_fee_rate` (fonte
  única) em vez de fixar 5%.
- Documentadas as decisões conscientes: CORS `*` (seguro com auth por Bearer) e rate-limit
  fail-open (disponibilidade > bloqueio).

## Ação do operador (não corrigível só no código)
- **Aplicar `0013` no banco de produção** — sem isso as correções V1/V2/V5/V8 não valem.
- **Setar secrets:** `MP_WEBHOOK_SECRET` (do painel MP) e `MP_STATE_SECRET`; configurar a
  assinatura do webhook no Mercado Pago.
- **Rotacionar credenciais expostas** (o access token de teste do MP e senhas de contas de
  teste foram compartilhados em chat) e **nunca** colar secrets de produção em chat/repositório.
- **Supabase Auth:** ativar "Leaked password protection", confirmar rate limits de login/OTP,
  avaliar MFA para a conta ADMIN.
- **Criar o ADMIN manualmente** via SQL (service_role) — após o fix, ninguém se auto-promove.

## Checklist de hardening
- [OK] Broken Access Control (profiles/bookings/contracts/transactions) — triggers + WITH CHECK
- [OK] Integridade de preço e de pagamento (freeze + webhook fonte única + idempotência)
- [OK] Headers: CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy
- [OK] Exposição de PII no link de pagamento (RPC com campos mínimos)
- [OK] Segredos fora do frontend/repo; `.env` no `.gitignore`
- [OK] OAuth com `state` assinado; `mp_credentials` só service_role
- [PENDENTE] Aplicar migration `0013` + setar `MP_WEBHOOK_SECRET`/`MP_STATE_SECRET` (operador)
- [PENDENTE] Leaked-password protection / MFA admin no painel Supabase (operador)
- [PENDENTE] Rotacionar credenciais de teste expostas (operador)
- [PENDENTE] Rotação de token MP via `refresh_token` quando `expires_at` passar
- [N/A] SQLi/NoSQLi — acesso via PostgREST/RPC parametrizado (sem SQL string montada)

## Como aplicar
1. SQL Editor → rode `supabase/migrations/0004_security.sql` e depois `0013_security_hardening.sql`.
2. Redeploy: `supabase functions deploy mp-oauth mp-oauth-start mp-webhook mp-create-preference notify`.
3. Secrets: `supabase secrets set MP_STATE_SECRET=<aleatório> MP_WEBHOOK_SECRET=<do painel MP>`.
