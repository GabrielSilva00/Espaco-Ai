# Manual de Operação — EspaçoAI

Tudo que **você** precisa fazer manualmente (eu não tenho acesso às suas contas/segredos).
Os passos estão em ordem. O que é só para produção está marcado com 🏭.

> 🚀 **Para publicar em produção com pagamento ativo, siga o `GO-LIVE.md`** (raiz do repo):
> ele traz a ordem definitiva (teste → produção), comandos em **PowerShell** e a amarração
> de domínio/Vercel/Mercado Pago/Resend. Este manual cobre a base (schema, seed, functions);
> as seções 3–5 abaixo continuam válidas como referência, mas o `GO-LIVE.md` é o roteiro
> canônico para o lançamento.

---

## 0. Pré-requisitos (uma vez)

- **Node.js 18+** e **npm** (você já tem).
- **Supabase CLI** (você já tem) — `supabase --version`.
- Contas: **Supabase**, **Mercado Pago** (Developers), **Resend** (e-mail).

---

## 1. Rodar localmente em modo demo (sem nada externo)

```bash
cd client
npm install
npm run dev
```
Abre em `http://localhost:5173`. Use os logins de demonstração (qualquer senha):
- Cliente: `maria.silva@email.com`
- Anfitrião: `roberto.lima@email.com` (acessa o painel `/anfitriao`)

Nesse modo tudo é mock (em memória). Para usar dados reais, siga para o passo 2.

---

## 2. Supabase (banco + auth + storage)

### 2.1 Criar o projeto
1. Em [supabase.com](https://supabase.com) → **New project**. Guarde a **senha do banco**.
2. Em **Project Settings → API**, copie **Project URL** e a chave **anon / public**.

### 2.2 Aplicar o schema (SQL Editor → New query → cole e Run, NESTA ORDEM)
Aplique **todas** as migrations em ordem numérica, da `0001` até a mais recente
(`supabase/migrations/*.sql`). As críticas de segurança/LGPD são a `0004`, a `0013` e a
`0015` — não pule nenhuma. Destaques além do schema base:
- `0004_security.sql` — RLS/views seguras (LGPD).
- `0006_lgpd.sql` — registro de consentimento.
- `0010_site_settings.sql` — painel do desenvolvedor (contato/taxa) + `is_admin()`.
- `0013_security_hardening.sql` — endurecimento (access control, integridade, headers).
- `0015_handle_new_user.sql` — cria o perfil via trigger (destrava confirmação de e-mail).

> Se preferir a CLI: `supabase link --project-ref <REF>` e `supabase db push` aplica as
> migrations. (Se elas foram aplicadas manualmente pelo SQL Editor, o `db push` pode acusar
> que já existem — nesse caso continue pelo SQL Editor.)

### 2.2.1 Criar os usuários de teste e popular os dados ⚠️ (faça nesta ordem)
O login do seed antigo via SQL é frágil. Use este caminho confiável:
1. **Authentication → Users → "Add user"** e crie os dois (marque **"Auto Confirm User"**):
   - `roberto.lima@email.com` — senha `senha123` (anfitrião)
   - `maria.silva@email.com` — senha `senha123` (cliente)
2. No **SQL Editor**, rode **`supabase/seed_app.sql`** (ele anexa perfis, 6 espaços,
   reservas em vários estados, avaliações, transações e uma conversa aos usuários acima).
   É re-executável.

> Não use mais o `supabase/seed.sql` antigo (ele tentava inserir em `auth.users` via SQL).

### 2.3 Configurar autenticação
- **Authentication → Providers → Email** → desligue **"Confirm email"** (assim o cadastro já
  entra logado). 🏭 Em produção, prefira manter a confirmação ligada.
- **Authentication → Rate Limits** → ajuste os limites de login/cadastro/recuperação (proteção
  contra força bruta). Isso é configurado **no painel**, não no código.

### 2.4 Ligar o app ao Supabase
Edite `client/.env` (já existe; é ignorado pelo git):
```
VITE_USE_SUPABASE=true
VITE_SUPABASE_URL=https://SEU-REF.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-key
```
Reinicie o `npm run dev` (o Vite só lê o `.env` ao iniciar).

---

## 3. Mercado Pago — split de pagamento

### 3.1 Criar a aplicação
1. [Mercado Pago Developers](https://www.mercadopago.com.br/developers) → **Suas integrações →
   Criar aplicação** (modelo **Marketplace / Pagamentos**).
2. Anote: **Client ID**, **Client Secret**, **Access Token** (use os de **teste** primeiro).
3. Em **Webhooks/Notificações** da aplicação, gere/anote a **chave secreta de assinatura**
   (vira o `MP_WEBHOOK_SECRET`).

### 3.2 Gerar um segredo para o state do OAuth
Gere uma string aleatória forte (`MP_STATE_SECRET`):
- Git Bash: `openssl rand -hex 32`
- PowerShell: `-join ((48..57)+(97..102) | Get-Random -Count 64 | ForEach-Object {[char]$_})`

### 3.3 Deploy das Edge Functions
```bash
supabase functions deploy mp-create-preference
supabase functions deploy notify
supabase functions deploy mp-oauth-start
supabase functions deploy delete-account
supabase functions deploy mp-oauth   --no-verify-jwt
supabase functions deploy mp-webhook --no-verify-jwt
```
(`--no-verify-jwt` nas duas últimas porque são chamadas pelo próprio Mercado Pago, sem o
token do usuário.)

### 3.4 Definir os segredos das functions
`SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` são injetados
automaticamente — **não** precisa setar. Os demais:
```bash
supabase secrets set \
  MP_CLIENT_ID=... MP_CLIENT_SECRET=... MP_ACCESS_TOKEN=... \
  MP_REDIRECT_URI=https://SEU-REF.supabase.co/functions/v1/mp-oauth \
  MP_WEBHOOK_URL=https://SEU-REF.supabase.co/functions/v1/mp-webhook \
  MP_STATE_SECRET=<o segredo do 3.2> \
  MP_WEBHOOK_SECRET=<a chave do 3.1> \
  APP_URL=http://localhost:5173
```
🏭 Em produção, `APP_URL` = a URL pública do site.

### 3.5 Configurar no painel do Mercado Pago
- **Redirect URI** = o mesmo valor de `MP_REDIRECT_URI`.
- **URL de notificações (webhook)** = o mesmo valor de `MP_WEBHOOK_URL`.

### 3.6 Ligar no frontend
Em `client/.env`:
```
VITE_MP_CLIENT_ID=seu-client-id
```
Sem essa variável, o app fica em "modo demo" (conexão simulada e checkout sem redirecionar).

### 3.7 Testar
1. Entre como anfitrião → **Configurações** → **Conectar com Mercado Pago** (autorize com uma
   conta **vendedor de teste**).
2. Entre como cliente → reserve um espaço → **Confirmar e pagar** → você é levado ao Checkout
   Pro. Pague com um **cartão de teste** do MP. O webhook confirma a reserva e dispara o e-mail.

---

## 4. E-mail transacional (Resend)

1. Conta em [resend.com](https://resend.com) → **API Keys** → criar uma chave.
2. 🏭 **Domains** → verifique um domínio para enviar de `reservas@seudominio.com`. (Em teste,
   dá para enviar de `onboarding@resend.dev` para o **seu próprio** e-mail.)
3. Segredos:
   ```bash
   supabase secrets set RESEND_API_KEY=re_... EMAIL_FROM="EspaçoAI <reservas@seudominio.com>"
   ```
4. O deploy da `notify` já foi feito no passo 3.3.

---

## 5. 🏭 Publicar o site (produção)

1. Suba o `client/` em **Vercel** ou **Netlify** (framework Vite/React).
2. Configure as variáveis de ambiente lá (as mesmas do `client/.env`):
   `VITE_USE_SUPABASE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MP_CLIENT_ID`.
3. Atualize o secret `APP_URL` (passo 3.4) para a URL pública e re-deploye as functions.
4. Atualize a **Redirect URI** e a **URL de webhook** no painel do MP para os domínios de
   produção.
5. Troque as credenciais de **teste** do Mercado Pago pelas de **produção**.

---

## 6. Checklist de segurança (não pule)

- [ ] Migrations **0004** e **0005** aplicadas (sem elas, dados pessoais ficam expostos).
- [ ] `client/.env` **não** está no git (já está no `.gitignore`).
- [ ] **Nunca** colocar `service_role key`, `MP_CLIENT_SECRET` ou `MP_ACCESS_TOKEN` no
      frontend/`.env` do client — só em `supabase secrets`.
- [ ] `MP_WEBHOOK_SECRET` definido (senão o webhook não valida assinatura).
- [ ] Confirmar no painel (Auth → Rate Limits) limites de login/cadastro.
- [ ] Detalhes e justificativas em **`SECURITY.md`**.

---

## 7. 🏭 LGPD — pendências operacionais (fora do código atual)

O código já minimiza exposição de dados (RLS + views seguras) e implementa:
- ✅ **Páginas de Política de Privacidade e Termos** (`/privacidade`, `/termos`), linkadas no
  rodapé e no cadastro.
- ✅ **Exclusão de conta** em *Perfil → Segurança → Excluir conta* (anonimiza PII, apaga
  credenciais do MP e bloqueia o login via Edge Function `delete-account`; preserva registros
  legais como contratos).
- ✅ **Registro de consentimento** (data/versão dos termos gravadas no cadastro).

Ainda depende de você (produto/jurídico):
- **Revisão jurídica** dos textos de Termos/Privacidade (hoje são modelos).
- Nomear um **DPO** real e o canal de contato (hoje `privacidade@espacoai.com.br`, ajuste).
- Definir formalmente prazos de **retenção** por tipo de dado.

---

## 8. Comandos úteis

```bash
# Desenvolvimento
cd client && npm run dev          # app local
npm run build                     # checa tipos + build de produção

# Supabase
supabase link --project-ref <REF>
supabase db push                  # aplica migrations no projeto linkado
supabase functions deploy <nome>  # deploy de uma function
supabase secrets list             # ver secrets definidos (sem valores)
```
