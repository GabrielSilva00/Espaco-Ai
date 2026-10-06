# Migração da hospedagem: Vercel → Cloudflare

O site (`client/`) é uma SPA estática (Vite + React). Na Cloudflare ele roda como
**Worker com Static Assets**, sem servidor próprio. Backend, e-mails e pagamentos continuam no
**Supabase** (Edge Functions) e não mudam de lugar.

Já está no repositório:

| Arquivo | Para quê |
|---|---|
| `client/wrangler.jsonc` | Config do deploy: pasta `dist/`, fallback de SPA (rotas como `/espaco/x` devolvem o `index.html`) |
| `client/public/_headers` | Cabeçalhos de segurança (CSP, HSTS, X-Frame-Options…) iguais aos do `vercel.json`, mais cache de 1 ano para `/assets/*` |
| `client/public/robots.txt`, `sitemap.xml`, `og-image.jpg` | SEO e prévia de link (WhatsApp/redes) |

Validado localmente com `npx wrangler deploy --dry-run` e `npx wrangler dev`: a rota SPA responde 200,
os cabeçalhos de segurança e de cache são aplicados.

---

## 1. Antes de tudo

1. Faça o merge da branch `feat/ux-redesign` na `master` e o push para o GitHub.
2. **Publique as Edge Functions** (os textos dos e-mails mudaram):
   ```bash
   supabase functions deploy
   ```

## 2. Criar o projeto na Cloudflare (deploy pelo GitHub)

Painel da Cloudflare → **Workers & Pages → Create → Import a repository** → escolha o repositório.

| Campo | Valor |
|---|---|
| Root directory | `client` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

**Variáveis de BUILD** (Settings → Build → *Variables and secrets*). O Vite lê essas variáveis
no momento do build; colocá-las como variáveis de *runtime* do Worker **não tem efeito**:

| Variável | Valor |
|---|---|
| `VITE_USE_SUPABASE` | `true` |
| `VITE_SUPABASE_URL` | URL do projeto Supabase de produção |
| `VITE_SUPABASE_ANON_KEY` | chave *anon* (pública) do Supabase |
| `VITE_MP_CLIENT_ID` | Client ID do app do Mercado Pago |
| `NODE_VERSION` | `22` |

> Sem `VITE_USE_SUPABASE=true` o site sobe em **modo demonstração** (dados falsos, qualquer senha entra).
> Confira isso no primeiro deploy.

O primeiro deploy gera um endereço `https://gfespaco.<sua-conta>.workers.dev`. Teste o site inteiro
nele **antes** de mexer no domínio.

## 3. Domínio `gfespaco.com.br`

O domínio precisa virar uma **zona da Cloudflare** (Custom Domains do Workers só funciona assim).

1. Cloudflare → **Add a site** → `gfespaco.com.br`. Ela importa os registros DNS atuais.
2. **CONFIRA OS REGISTROS DE E-MAIL antes de trocar os nameservers.** As caixas
   `sac@gfespaco.com.br` e `contato@gfespaco.com.br` e o envio pelo Resend dependem deles:
   - `MX` do provedor de e-mail;
   - `TXT` de SPF (`v=spf1 …`), DKIM do Resend/provedor e DMARC (`_dmarc`);
   - qualquer `CNAME`/`TXT` de verificação (Google, Resend, Mercado Pago).
   Se algum faltar, o e-mail para de funcionar.
3. No registrador (ex.: Registro.br), troque os **nameservers** para os dois que a Cloudflare indicar.
4. Quando a zona ficar **Active**: Workers → `gfespaco` → **Settings → Domains & Routes → Add →
   Custom domain** → `gfespaco.com.br` e também `www.gfespaco.com.br`.
5. Remova os registros antigos que apontavam para a Vercel (`A 76.76.21.21` / `CNAME cname.vercel-dns.com`),
   se ainda existirem.
6. Em **SSL/TLS**, use o modo **Full (strict)**. Em **Speed → Optimization**, deixe o
   **Rocket Loader desligado**: ele reescreve scripts e quebra com a CSP e com o Mercado Pago.
7. Só depois de tudo funcionando no domínio, apague o projeto na Vercel e o `client/vercel.json`.

> Se ativar o *Cloudflare Web Analytics*, ele injeta `static.cloudflareinsights.com`. Adicione esse
> domínio em `script-src` e `connect-src` no `public/_headers`, senão a CSP bloqueia.

## 4. O que conferir fora da Cloudflare

Como o domínio continua o mesmo (`gfespaco.com.br`), quase nada muda. Revise:

- **Supabase → Authentication → URL Configuration**: *Site URL* = `https://gfespaco.com.br`.
  Em *Redirect URLs* mantenha `https://gfespaco.com.br/**`. Para testar no `*.workers.dev`,
  adicione temporariamente `https://gfespaco.<sua-conta>.workers.dev/**`.
- **Google Cloud (OAuth)**: as origens autorizadas continuam `https://gfespaco.com.br`. Para testar o
  login Google no `workers.dev`, adicione essa origem temporariamente.
- **Secrets das Edge Functions** (`supabase secrets list`): `APP_URL=https://gfespaco.com.br` e
  `EMAIL_FROM` continuam iguais. `MP_REDIRECT_URI`/`MP_WEBHOOK_URL` apontam para o Supabase e não mudam.
- **Mercado Pago**: o webhook aponta para a Edge Function do Supabase, então não muda. Mantenha o
  modo Marketplace ativo para o split (ver observações do projeto).

## 4.1 Supabase: correções de login/cadastro e e-mails (antes de abrir ao público)

```bash
supabase db push                                  # aplica a migration 0047_auth_email_verified
supabase functions deploy mp-webhook notify       # aviso ao anfitrião + confirmação só de reserva paga
```

No painel do Supabase → **Authentication**:
- **Sign In / Providers → Email**: deixe **Confirm email** LIGADO (evita contas com e-mail de outra pessoa).
- **Providers → Google**: ligado, com o Client ID/Secret do Google Cloud.
- Vínculo automático de identidades (padrão do Supabase): quem tem conta por e-mail e entra
  com o Google usando o **mesmo e-mail** cai na **mesma conta**. Não ligue "manual linking".
- **Emails → SMTP Settings**: configure um SMTP próprio (Resend ou o mesmo Gmail do painel).
  O SMTP padrão do Supabase envia poucos e-mails por hora e não serve para produção:
  confirmação de cadastro e "esqueci a senha" deixam de chegar.
- **URL Configuration**: Site URL `https://gfespaco.com.br` e Redirect URL `https://gfespaco.com.br/**`.

Secrets das Edge Functions: confira `APP_URL=https://gfespaco.com.br` (vai no botão "Abrir o painel"
do e-mail de nova reserva) e o back-end de e-mail (SMTP no painel do desenvolvedor ou `RESEND_API_KEY`).

## 5. Checklist pós-migração

- [ ] Home carrega com vídeo; `/espaco/<slug>` aberto direto (F5) não dá 404
- [ ] Login por e-mail e por Google; cadastro novo recebe e-mail de confirmação
- [ ] Conta criada por e-mail entra pelo Google (mesmo e-mail) na MESMA conta, sem pedir cadastro de novo
- [ ] Cadastro com e-mail já usado mostra "Este e-mail já tem cadastro"
- [ ] Anfitrião recebe o e-mail "Nova reserva confirmada" após um pagamento de teste
- [ ] Reserva de teste até o pagamento (cartão de teste ou Pix) e e-mail de confirmação
- [ ] Painel do anfitrião: conectar Mercado Pago, gerar link de pagamento
- [ ] Contrato abre e baixa o PDF
- [ ] `https://gfespaco.com.br/robots.txt` e `/sitemap.xml` respondem
- [ ] Prévia do link no WhatsApp mostra a imagem
- [ ] E-mails `sac@`/`contato@` recebendo normalmente (registros MX preservados)

## Deploy manual (alternativa ao GitHub)

```bash
cd client
npx wrangler login
# defina as VITE_* no .env.production (não versionado) antes do build
npm run build
npx wrangler deploy
```
