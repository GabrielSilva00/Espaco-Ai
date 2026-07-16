# Runbook — Ações de operador do endurecimento (Fase 13)

As correções da Fase 13 (`SECURITY.md`) já estão **no código**, mas só passam a **valer em
produção** depois das ações abaixo — elas dependem das suas contas/painéis (Supabase, Mercado
Pago) e por isso não podem ser feitas só no repositório.

Execute **na ordem**. Cada bloco `bash` você roda no terminal (pode colar aqui no chat com o
prefixo `!` que eu acompanho a saída). Os blocos `sql` vão no **SQL Editor** do painel Supabase.

Projeto Supabase: **`pexsrxbtkwxgbpbotvzg`** (`EspaçoAi`).
URL base das functions: `https://pexsrxbtkwxgbpbotvzg.supabase.co/functions/v1/`

> ⚠️ **Nunca** cole `service_role key`, `MP_CLIENT_SECRET`, `MP_ACCESS_TOKEN` ou qualquer secret
> de produção em chat, commit ou issue. Se algum já foi compartilhado, ele é considerado
> **comprometido** → rotacione (passo 4).

---

## 0. Pré-check (read-only, seguro)

```bash
supabase link --project-ref pexsrxbtkwxgbpbotvzg   # só se ainda não estiver linkado
supabase migration list                            # compara Local x Remote — mostra o que falta
```

Se a coluna **Remote** já mostrar `0013`, o passo 1 está feito — pule para o 2.

---

## 1. Aplicar a migração 0013

```bash
supabase db push        # aplica TODAS as pendentes (0007..0013) na ORDEM correta
```

> **Por que não colar só a 0013?** A `0013` lê `site_settings.service_fee_rate`, coluna criada
> apenas na `0012`. Se o banco de produção ainda não tem 0007–0012, aplicar a 0013 sozinha
> **falha**. O `db push` resolve porque aplica as pendentes em sequência.
>
> Se o `db push` reclamar de histórico fora de ordem (migração aplicada manualmente antes),
> caia para o **SQL Editor** e cole os arquivos que faltam **na ordem** `0007 → 0008 → … → 0013`.
> Todos são idempotentes.

---

## 2. Redeploy das Edge Functions

Necessário porque o **código** das functions mudou na Fase 13 (o `mp-webhook` virou
_fail-closed_, o `mp-create-preference` recusa reservas adulteradas) — não é só troca de secret.

```bash
supabase functions deploy mp-create-preference notify mp-oauth-start delete-account
supabase functions deploy mp-oauth   --no-verify-jwt
supabase functions deploy mp-webhook --no-verify-jwt
```

> `--no-verify-jwt` só em `mp-oauth` e `mp-webhook`: são chamadas pelo próprio Mercado Pago, sem
> o JWT do usuário (ver `MANUAL-OPERACAO.md` §3.3).

---

## 3. Secrets + assinatura do webhook no Mercado Pago

### 3.1 Gerar `MP_STATE_SECRET` (string aleatória forte, sua)

- PowerShell:
  ```powershell
  -join ((48..57)+(97..102) | Get-Random -Count 64 | ForEach-Object {[char]$_})
  ```
- Git Bash / openssl:
  ```bash
  openssl rand -hex 32
  ```

### 3.2 Pegar `MP_WEBHOOK_SECRET` no painel do MP

Mercado Pago Developers → **Sua aplicação → Webhooks/Notificações** → copie a **chave secreta de
assinatura**. É ela que gera o header `x-signature` validado em `mp-webhook`.

### 3.3 Definir os secrets

```bash
supabase secrets set MP_STATE_SECRET=<gerado-em-3.1> MP_WEBHOOK_SECRET=<do-painel-3.2>
supabase secrets list        # confirma os nomes (não mostra valores)
```

### 3.4 Configurar no painel do MP

- **URL de notificações (webhook)** =
  `https://pexsrxbtkwxgbpbotvzg.supabase.co/functions/v1/mp-webhook`
- **Ativar a assinatura** do webhook.

> Depois da Fase 13 o webhook é **fail-closed**: sem `MP_WEBHOOK_SECRET` definido ele **rejeita**
> toda notificação (401). Ou seja, sem os passos 3.2–3.4 os pagamentos param de confirmar.
> (Só para dev local existe o override `MP_WEBHOOK_ALLOW_UNSIGNED=true` — **não use em produção**.)

---

## 4. Rotacionar credenciais expostas

Qualquer credencial que já apareceu em chat/repositório está comprometida.

- **Access Token do MP:** gere um novo no painel (revogando o antigo) e atualize:
  ```bash
  supabase secrets set MP_ACCESS_TOKEN=<novo-token>
  ```
- **Contas de teste do MP** cujas senhas foram compartilhadas: troque as senhas (ou recrie as
  contas de teste).
- Reforce a regra do topo deste runbook: secrets só em `supabase secrets` / painel, nunca no
  frontend, no `.env` versionado, em chat ou em commit.

---

## 5. Supabase Auth (painel)

- **Authentication → Providers → Email / Password policy → ativar "Leaked password protection"**
  (bloqueia senhas vazadas em breaches conhecidos).
- **Authentication → Rate Limits:** confirmar limites de **login**, **OTP** e **recuperação de
  senha** (proteção contra força bruta) — isso é só no painel, não no código.
- **MFA:** avaliar habilitar TOTP e **enrolar a conta ADMIN** (a mais sensível: acessa `/admin`,
  contato do site e taxa de serviço).

---

## 6. Criar o ADMIN manualmente

**Pré-requisito:** o usuário do admin já precisa existir em **Authentication → Users** (crie por
_Add user_ com _Auto Confirm_, ou faça o cadastro pelo app antes).

```sql
-- Bootstrap do PRIMEIRO admin no SQL Editor.
-- set_config faz is_service_role() retornar true SÓ nesta transação, para que o trigger
-- guard_profile_update (da 0013) deixe a promoção passar.
begin;
  select set_config('request.jwt.claims', '{"role":"service_role"}', true);

  update public.profiles p
     set role = 'ADMIN'
    from auth.users u
   where u.id = p.id
     and u.email = '<email-do-admin>';   -- << troque pelo e-mail real
commit;

-- Conferir:
select p.id, u.email, p.role
  from public.profiles p
  join auth.users u on u.id = p.id
 where p.role = 'ADMIN';
```

> **Por que o `set_config`?** Depois da 0013, o trigger `guard_profile_update` congela `role`
> para quem não é `service_role` nem admin. No SQL Editor o claim `service_role` **não** está
> setado e ainda **não existe** admin, então um `UPDATE ... SET role='ADMIN'` cru é **revertido
> silenciosamente** (o `select` de conferência viria vazio). O `set_config` contorna isso só
> dentro da transação.
>
> **Alternativa equivalente** (se preferir não mexer no claim):
> ```sql
> alter table public.profiles disable trigger trg_guard_profile;
> update public.profiles p set role='ADMIN'
>   from auth.users u where u.id=p.id and u.email='<email-do-admin>';
> alter table public.profiles enable trigger trg_guard_profile;   -- NÃO esqueça de reabilitar
> ```

Depois deste bootstrap, novos admins podem ser promovidos normalmente por um admin existente
(a função `is_admin()` já libera o `WITH CHECK`), sem contornar o trigger.

---

## 7. Verificação end-to-end

| # | O quê | Como conferir | Esperado |
|---|-------|---------------|----------|
| 1 | 0013 aplicada | `supabase migration list` | `0013` na coluna Remote |
| 1b| Objetos criados | SQL abaixo | 4 linhas |
| 2 | Anti-escalonamento | Logado como usuário comum, tentar `update profiles set role='ADMIN'` via app/REST | continua `CLIENT` |
| 3 | Webhook fail-closed | POST no webhook **sem** `x-signature` válido | `401` |
| 4 | ADMIN | O e-mail escolhido faz login e abre `/admin` | acessa contato + taxa |
| 5 | Secrets | `supabase secrets list` | `MP_STATE_SECRET` e `MP_WEBHOOK_SECRET` presentes |

```sql
-- Verificação 1b (SQL Editor)
select proname from pg_proc
 where proname in ('guard_profile_update','guard_booking_update',
                   'guard_contract_update','is_service_role');
```

Ao concluir cada ação, marque os itens `[PENDENTE]` correspondentes em `SECURITY.md` (checklist
da Fase 13) e no §6 de `MANUAL-OPERACAO.md`.
