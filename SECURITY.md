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

## Como aplicar
1. SQL Editor → rode `supabase/migrations/0004_security.sql`.
2. Redeploy: `supabase functions deploy mp-oauth mp-oauth-start mp-webhook mp-create-preference notify`.
3. Secrets novos: `supabase secrets set MP_STATE_SECRET=<aleatório> MP_WEBHOOK_SECRET=<do painel MP>`.
