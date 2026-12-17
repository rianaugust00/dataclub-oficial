# Publicar na Vercel: o mínimo seguro

Lista para colocar o DataClub no ar. Marcado com **[você]** o que só pode ser feito no painel de cada serviço; o resto já está no código.

## O que o código já garante

- Nenhum segredo no repositório nem no histórico do Git (`.env.local` é ignorado; `.env.example` só tem valores de exemplo).
- O acesso anônimo ao banco chama somente `pesquisa_publica` e `enviar_resposta`; todas as outras funções e tabelas respondem "permission denied". Os Security Advisors do Supabase estão sem alertas.
- As rotas de IA exigem login, conferem a origem da requisição e limitam cada conta a 10 usos de IA por hora.
- A coleta pública limita 120 respostas por minuto e 10.000 por pesquisa (migração 7), recusa corpos acima de 100 KB e só aceita a requisição vinda do próprio site.
- Cabeçalhos de segurança em todas as rotas (`next.config.ts`): sem frames de terceiros, `nosniff`, HSTS, política de referência e de permissões.
- Content-Security-Policy com nonce novo a cada página (`src/middleware.ts`, `src/lib/security-headers.ts`): só rodam scripts do próprio app; script injetado ou atributo `onerror` em HTML é bloqueado pelo navegador.
- Erros: o usuário vê só mensagens em português e, nas telas de erro, um código de referência. O detalhe técnico vai para o log do servidor (Vercel → Logs) como uma linha JSON com `scope`, sem respostas, textos de pesquisa, e-mails nem tokens (`src/lib/errors.ts`).
- `npm audit` sem vulnerabilidades: o PostCSS interno do Next 15 é forçado para a versão corrigida (`overrides` no `package.json`).
- Páginas de pesquisa pública não são indexadas (`noindex`).

## 1. Antes do deploy

1. **[você]** Criar o repositório no GitHub e enviar o código (`git remote add origin ...` e `git push -u origin main`). O projeto ainda não tem remoto.
2. **[você]** Aplicar a migração 7 no Supabase (SQL Editor, colando `supabase/migrations/20261217000100_limite_de_respostas.sql`). Sem ela, o limite de respostas não existe no banco.
3. **[você]** Apagar os dados de teste: a conta `teste.dataclub@example.com` (Authentication → Users) e suas pesquisas.

## 2. Variáveis de ambiente na Vercel

| Variável | Valor | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto | Pública por natureza |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave `sb_publishable_...` | Pública por natureza |
| `ANTHROPIC_API_KEY` | chave da Anthropic | **Só no servidor.** Nunca com prefixo `NEXT_PUBLIC` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` (recomendado) | O padrão do código é o Opus, mais caro e mais lento |

Nunca coloque a chave `sb_secret_...` (service role) na Vercel: o app não a usa e ela ignora todas as regras de acesso do banco.

## 3. Supabase (Authentication)

1. **[você]** URL Configuration: trocar o *Site URL* pelo domínio da Vercel e incluir em *Redirect URLs* `https://SEU-DOMINIO/auth/callback**`. Sem isso, o link de confirmação por e-mail leva para `localhost`.
2. **[você]** Manter **Confirm email** ligado (já está).
3. **[você]** Configurar um SMTP próprio (Resend, Postmark, SES...). O envio de e-mail padrão do Supabase serve só para testes e tem limite muito baixo por hora: poucos cadastros já travam a confirmação.
4. **[você]** Opcional: *Attack Protection* com CAPTCHA no cadastro, se aparecer cadastro automatizado.

## 4. Custo e limites

- **[você]** Anthropic Console → definir um **limite de gasto mensal** para a chave. É a proteção que impede surpresa na fatura, qualquer que seja o uso.
- Cada conta gera no máximo 10 usos de IA por hora, mas qualquer pessoa com e-mail válido pode criar conta. O limite de gasto cobre esse caso.
- A análise por IA pode levar até ~90 s (`maxDuration` da rota). A Vercel documenta 300 s como limite no plano Hobby ([limites de funções](https://vercel.com/docs/functions/limitations)); confirme no seu plano.
- O plano Hobby da Vercel é para uso pessoal e não comercial. Se o DataClub for cobrar ou promover um negócio, use Pro (confira os [termos de uso justo](https://vercel.com/docs/limits/fair-use-guidelines)).

## 5. Riscos conhecidos e aceitos por enquanto

| Risco | Por que fica | Quando resolver |
|---|---|---|
| Estilos inline permitidos no CSP (`style-src 'unsafe-inline'`) | O React e o `next/font` usam atributos `style`; estilo não executa código | Se o CSS passar a vir de terceiros |
| `overrides` do PostCSS no `package.json` | Corrige o alerta sem migrar de versão maior | Remover ao migrar para o Next 16 |
| A coleta é limitada por pesquisa, não por IP | O banco não enxerga o IP. Um limite por IP é feito no firewall da Vercel | Se houver abuso: regra de *rate limit* no Vercel Firewall para `/api/public/*` |
| Sem tela de exclusão de conta | O banco já apaga tudo em cascata; falta o passo no servidor com a chave de serviço | Antes de divulgar amplamente (LGPD) |
| Sem política de privacidade e termos de uso | Texto jurídico precisa de revisão | **Antes de divulgar o link**: o app coleta e-mails e respostas, e envia conteúdo à Anthropic |

## 6. Conferir depois do deploy

1. `curl -sI https://SEU-DOMINIO/login` deve listar `x-frame-options`, `strict-transport-security` e `content-security-policy` com `script-src 'self' 'nonce-...' 'strict-dynamic'`. No navegador, o console não deve mostrar nenhum aviso de "Content Security Policy".
2. Criar uma conta real (o e-mail de confirmação deve chegar e abrir o domínio certo), criar uma pesquisa, gerar o questionário, publicar e responder pelo link.
3. Em Supabase → Advisors → Security, rodar de novo e confirmar que continua sem alertas.
