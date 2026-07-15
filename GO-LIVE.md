# Go-Live em produção — Mercado Pago, Resend e publicação (ordem definitiva)

Runbook para colocar o EspaçoAI no ar **com pagamento online ativo**. Cobre, na ordem
correta: **split de pagamento (Mercado Pago)**, **e-mail transacional (Resend)** e a
**publicação com domínio próprio**. Os passos batem 1:1 com o código real das Edge Functions
(`supabase/functions/*`) e do frontend (`client/src/lib/payments.ts`). Projeto Supabase:
`pexsrxbtkwxgbpbotvzg` (chamado de `<REF>` abaixo).

> Nada aqui é código novo — é configuração externa (MP, Resend, Supabase, Vercel) mais o
> deploy das functions que já existem. Onde há comando, ele está em **PowerShell** (Windows).
> Para o restante da operação (schema, seed, exclusão de conta LGPD), veja `MANUAL-OPERACAO.md`.

---

## Modelo mental (leia antes — evita 90% dos erros)

O sistema tem **dois grupos de URL** e confundi-los é o erro clássico:

- **URLs FIXAS (não dependem do seu domínio):** as Edge Functions ficam sempre em
  `https://<REF>.supabase.co/functions/v1/<nome>`. São elas que viram o **Redirect URI** e
  o **Webhook** do Mercado Pago. **Não mudam** quando você compra o domínio.
  - `MP_REDIRECT_URI` = `https://<REF>.supabase.co/functions/v1/mp-oauth`
  - `MP_WEBHOOK_URL`  = `https://<REF>.supabase.co/functions/v1/mp-webhook`
- **URLs que DEPENDEM do domínio:** só duas.
  - `APP_URL` = a URL pública do site (para onde o cliente volta após pagar e para onde o
    OAuth do anfitrião retorna). Ex.: `https://seudominio.com`.
  - `EMAIL_FROM` do Resend = `reservas@seudominio.com` (exige o domínio verificado no Resend).

Quem faz o quê no pagamento (split marketplace):
- `mp-oauth-start` → gera a URL de autorização (com `state` assinado) para o **anfitrião**
  conectar a conta MP dele.
- `mp-oauth` → callback: troca o `code` pelos tokens do anfitrião e salva em `mp_credentials`.
- `mp-create-preference` → usa o **access_token do anfitrião** para criar o Checkout Pro com
  `marketplace_fee = breakdown.serviceFee` (sua comissão) — o resto cai na conta dele.
- `mp-webhook` → o MP chama aqui quando o pagamento é aprovado; confirma a reserva
  (`PENDING → CONFIRMED`), grava a transação e dispara o e-mail. Usa o **access_token da SUA
  aplicação** (`MP_ACCESS_TOKEN`) para consultar o pagamento.

**Regra de ouro:** valide TUDO com credenciais de **teste** e só então vire a chave para
**produção** (última fase). Assim você nunca depura em cima de dinheiro real.

---

## Fase 0 — Pré-requisitos (uma vez)

- Supabase CLI logado e o projeto linkado:
  ```powershell
  supabase --version
  supabase login
  supabase link --project-ref pexsrxbtkwxgbpbotvzg
  ```
- Contas: **Mercado Pago Developers**, **Resend**. Domínio ainda pode não existir (compramos
  na Fase 5); até lá, `APP_URL` aponta para a URL da Vercel (`https://<projeto>.vercel.app`).

---

## Fase 1 — Deploy das Edge Functions (uma vez)

Sobe todas as funções que já existem no repo. As duas últimas usam `--no-verify-jwt` porque
são chamadas por serviços externos (o MP e o próprio navegador no retorno do OAuth), sem o
token do usuário.

```powershell
supabase functions deploy mp-create-preference
supabase functions deploy notify
supabase functions deploy mp-oauth-start
supabase functions deploy delete-account
supabase functions deploy mp-oauth   --no-verify-jwt
supabase functions deploy mp-webhook --no-verify-jwt
```

> `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são injetados
> automaticamente — **não** precisa setar.

---

## Fase 2 — Mercado Pago em TESTE + segredos

### 2.1 Criar a aplicação
1. [MP Developers](https://www.mercadopago.com.br/developers) → **Suas integrações → Criar
   aplicação** → modelo **Marketplace / Pagamentos** (precisa ser marketplace por causa do
   split via OAuth).
2. Anote da aba de credenciais (comece pelas de **TESTE**): **Client ID**, **Client Secret**,
   **Access Token**.
3. Aba **Webhooks/Notificações**: cadastre a URL `https://<REF>.supabase.co/functions/v1/mp-webhook`,
   marque o evento **Pagamentos (payment)**, e copie a **chave secreta de assinatura**
   → vira `MP_WEBHOOK_SECRET`.
4. Aba **OAuth / Redirect URLs**: cadastre a **Redirect URI**
   `https://<REF>.supabase.co/functions/v1/mp-oauth`.

### 2.2 Gerar o `MP_STATE_SECRET` (string aleatória forte, PowerShell)
```powershell
-join ((48..57)+(97..102) | Get-Random -Count 64 | ForEach-Object {[char]$_})
```
Copie o resultado.

### 2.3 Setar os segredos das functions
No PowerShell, **tudo em uma linha** (o `\` de quebra de linha do bash NÃO funciona aqui):
```powershell
supabase secrets set MP_CLIENT_ID=<teste> MP_CLIENT_SECRET=<teste> MP_ACCESS_TOKEN=<teste> MP_REDIRECT_URI=https://pexsrxbtkwxgbpbotvzg.supabase.co/functions/v1/mp-oauth MP_WEBHOOK_URL=https://pexsrxbtkwxgbpbotvzg.supabase.co/functions/v1/mp-webhook MP_STATE_SECRET=<gerado no 2.2> MP_WEBHOOK_SECRET=<do painel 2.1.3> APP_URL=https://<seu-projeto>.vercel.app
```
- Enquanto não há domínio, `APP_URL` = a URL atual da Vercel.
- **Nunca** defina `MP_WEBHOOK_ALLOW_UNSIGNED` em produção (o webhook é fail-closed de
  propósito: sem `MP_WEBHOOK_SECRET`, ele rejeita tudo).

Conferir (mostra só os nomes, sem valores):
```powershell
supabase secrets list
```

### 2.4 Ligar o client id no frontend
O front usa `VITE_MP_CLIENT_ID` (o mesmo Client ID, que é público) só para sair do "modo demo".
- Local: em `client/.env` → `VITE_MP_CLIENT_ID=<client id de teste>`.
- Produção: será setado nas env vars da Vercel (Fase 5).

---

## Fase 3 — E-mail transacional

O envio tem **dois back-ends** (o código escolhe automaticamente): **SMTP** (ex.: Gmail),
configurável pelo painel `/admin/email`, tem **prioridade**; se estiver desligado, cai no
**Resend** (por secrets). Escolha um:

### Opção A — SMTP do Gmail pelo painel (grátis, sem domínio)
1. Aplique a migration `supabase/migrations/0017_email_settings.sql` e faça deploy das
   functions de e-mail: `supabase functions deploy notify mp-webhook send-test-email`.
2. Na conta Google: ative a **verificação em 2 etapas** e gere uma **Senha de app**
   (Conta Google → Segurança → Senhas de app).
3. No site, logado como **ADMIN**, vá em **/admin → E-mail (SMTP)** e preencha: host
   `smtp.gmail.com`, porta `587`, usuário = seu Gmail, a **senha de app**, remetente = o Gmail.
   Marque **Ativar**, **Salvar** e clique em **Enviar teste** para validar.
   > A senha fica numa tabela protegida (só service_role/RPC de admin) e **nunca** é devolvida
   > ao navegador. Limite do Gmail: ~500 e-mails/dia.

### Opção B — Resend (recomendado quando houver domínio)
1. [resend.com](https://resend.com) → **API Keys** → criar chave (`re_...`).
2. **Em teste**, dá para enviar de `onboarding@resend.dev` **para o seu próprio e-mail** sem
   verificar domínio. A verificação de domínio (`reservas@seudominio.com`) fica para a Fase 6.
3. Setar segredos (uma linha) e deixar o SMTP **desligado** no painel:
   ```powershell
   supabase secrets set RESEND_API_KEY=re_... EMAIL_FROM="EspaçoAI <onboarding@resend.dev>"
   ```
   > Se `EMAIL_FROM` não for setado, o código usa `onboarding@resend.dev` como padrão.

---

## Fase 4 — Validar o fluxo ponta a ponta (ainda em TESTE)

Faça isso ANTES de mexer em domínio/produção. Precisa de **uma conta vendedor de teste** e
**uma conta comprador de teste** do MP (crie em *Suas integrações → Contas de teste*).

1. Entre no app como **anfitrião** → **Configurações → Conectar com Mercado Pago** → autorize
   com a **conta vendedor de teste**. Deve voltar com `?mp=connected` (isso grava o token do
   vendedor em `mp_credentials`; sem esse passo, o checkout devolve 409).
2. Entre como **cliente** → reserve um espaço → **Confirmar e pagar** → você é levado ao
   Checkout Pro. Pague com um **cartão de teste** do MP.
3. Verifique:
   - a reserva virou **CONFIRMED** (o `mp-webhook` fez isso — se ficou PENDING, veja os logs
     da função no painel do Supabase: assinatura do webhook ou `MP_ACCESS_TOKEN`);
   - entrou uma **transação** com `platform_fee` = sua comissão;
   - chegou o **e-mail** de confirmação.

Só avance quando os três acontecerem.

---

## Fase 5 — Comprar o domínio e publicar na Vercel

1. Compre o domínio (registrador de sua preferência).
2. Vercel → projeto → **Settings → Domains** → adicione o domínio e siga as instruções de
   **DNS** (CNAME/A) no registrador. Aguarde propagar + o SSL ficar verde.
3. Vercel → **Settings → Environment Variables** (ambiente **Production**) — estas precisam
   existir lá, não bastam no `.env` local:
   ```
   VITE_USE_SUPABASE=true
   VITE_SUPABASE_URL=https://pexsrxbtkwxgbpbotvzg.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   VITE_MP_CLIENT_ID=<client id de teste por enquanto>
   ```
   Depois de setar/alterar, faça um **redeploy** (o Vite lê as env só no build).

> As URLs de Redirect/Webhook do MP **não mudam** aqui (continuam em `supabase.co`).

---

## Fase 6 — Virar a chave para PRODUÇÃO

Agora que o site tem URL final e o fluxo já foi validado em teste:

### 6.1 Credenciais de produção do Mercado Pago
- Troque para as credenciais de **produção** da aplicação e atualize `APP_URL` para o domínio:
  ```powershell
  supabase secrets set MP_CLIENT_ID=<prod> MP_CLIENT_SECRET=<prod> MP_ACCESS_TOKEN=<prod> APP_URL=https://seudominio.com
  ```
- Vercel: troque `VITE_MP_CLIENT_ID` para o **client id de produção** → redeploy.
- No painel do MP, confirme que a **Redirect URI** e o **Webhook** (produção) apontam para as
  mesmas URLs `supabase.co/functions/v1/mp-oauth` e `.../mp-webhook`.
- **Importante:** cada anfitrião real precisa **reconectar** a conta MP (Configurações →
  Conectar), agora com a conta **real** dele — senão não há token de produção para o split.

### 6.2 Domínio de e-mail no Resend
- Resend → **Domains** → adicione `seudominio.com` e configure os registros **DNS** (SPF/DKIM).
- Depois de verificado:
  ```powershell
  supabase secrets set EMAIL_FROM="EspaçoAI <reservas@seudominio.com>"
  ```

### 6.3 URLs externas de login que dependem do domínio
Como o site mudou de endereço, atualize também (necessário para o login funcionar em produção):
- **Supabase → Authentication → URL Configuration:** `Site URL` e `Redirect URLs` com o domínio.
- **Google Cloud → Credenciais OAuth:** adicione o domínio nas **Origens JavaScript autorizadas**.

---

## Fase 7 — Verificação final

- Refaça o teste da Fase 4, agora **em produção** com uma conta/cartão reais de baixo valor:
  anfitrião conecta → cliente reserva e paga → reserva CONFIRMED → transação com comissão →
  e-mail chega de `reservas@seudominio.com`.
- Confira os **logs** das functions `mp-webhook`, `mp-create-preference` e `notify` no painel
  do Supabase (sem erros 401/409/502).
- Checklist de segredos em produção: `MP_WEBHOOK_SECRET` setado, `MP_WEBHOOK_ALLOW_UNSIGNED`
  **ausente**, `APP_URL` = domínio, credenciais MP de **produção**, `EMAIL_FROM` do domínio.

---

## Resumo dos segredos (referência rápida)

| Segredo | Onde vive | Vem de | Depende do domínio? |
|---|---|---|---|
| `MP_CLIENT_ID` / `MP_CLIENT_SECRET` / `MP_ACCESS_TOKEN` | supabase secrets | App do MP (teste→prod) | não |
| `MP_REDIRECT_URI` | supabase secrets | `.../functions/v1/mp-oauth` | não |
| `MP_WEBHOOK_URL` | supabase secrets | `.../functions/v1/mp-webhook` | não |
| `MP_WEBHOOK_SECRET` | supabase secrets | Painel MP (webhook) | não |
| `MP_STATE_SECRET` | supabase secrets | gerado (2.2) | não |
| `APP_URL` | supabase secrets | URL do site | **sim** |
| `RESEND_API_KEY` | supabase secrets | Resend | não |
| `EMAIL_FROM` | supabase secrets | Resend (domínio) | **sim** |
| `VITE_MP_CLIENT_ID` | env da Vercel + `.env` | = Client ID do MP (público) | não |
| `VITE_SUPABASE_URL` / `_ANON_KEY` / `VITE_USE_SUPABASE` | env da Vercel | Supabase | não |
