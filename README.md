# DataClub

Plataforma de pesquisas com IA. Você escreve o que quer descobrir, a IA monta um questionário editável, você publica um link, acompanha as respostas, pode recompensar com cupons e recebe indicadores e uma análise por IA ligada ao seu objetivo.

## Como funciona

1. **Objetivo:** na landing (ou em `/pesquisas/nova`) a pessoa escolhe o tipo de pesquisa e escreve o que quer descobrir.
2. **Questionário:** a IA propõe as perguntas; a pessoa edita, reordena e pode pedir a **revisão de um analista sênior** (IA).
3. **Configuração e publicação:** período, meta de respostas e link público. Depois de publicada, a pesquisa fica bloqueada para edição.
4. **Coleta:** qualquer pessoa responde pelo link, sem criar conta.
5. **Resultados:** com a coleta encerrada, indicadores calculados pelo banco e uma **análise por IA** com achados, evidências e limitações.

## Tecnologias

- [Next.js 15](https://nextjs.org) (App Router), React 18 e TypeScript
- Tailwind CSS v4 e CSS Modules, com tokens em `src/styles/tokens.css`
- [Supabase](https://supabase.com): autenticação por e-mail, banco Postgres com RLS e funções SQL
- [Claude](https://www.anthropic.com) (`@anthropic-ai/sdk`) para gerar, revisar e analisar
- Testes com `node:test` e [PGlite](https://pglite.dev) (Postgres em memória) para o banco

## Rodar localmente

Requisitos: Node.js 20 ou superior.

```bash
npm ci
cp .env.example .env.local   # preencha as variáveis abaixo
npm run dev                  # http://localhost:3000
```

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim | Chave publishable (`sb_publishable_...`) |
| `ANTHROPIC_API_KEY` | Para IA | Só no servidor. Sem ela, o app funciona com o modelo inicial de perguntas |
| `ANTHROPIC_MODEL` | Não | Modelo de geração e revisão (padrão `claude-opus-5-5`; `claude-sonnet-5-5` é mais barato e rápido) |
| `ANTHROPIC_ANALYSIS_MODEL` | Não | Modelo da análise de resultados (padrão: o mesmo de `ANTHROPIC_MODEL`) |

Nunca use a chave `service_role`/`sb_secret_...` no app nem coloque segredos em variáveis `NEXT_PUBLIC_*`.

### Banco de dados

Crie um projeto Supabase **vazio** e execute as migrações de `supabase/migrations/` na ordem do nome do arquivo. O passo a passo, o mapa do esquema e a configuração de autenticação estão em [supabase/SETUP.md](supabase/SETUP.md).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint |
| `npm test` | Todos os testes (inclui o banco via PGlite) |

## Estrutura

```
src/app/(marketing)/   Landing
src/app/(auth)/        Login e cadastro
src/app/pesquisas/     Área logada: lista, editor, publicação, respostas e resultados
src/app/p/[token]/     Formulário público de resposta
src/app/api/           Rotas de IA e de coleta pública
src/lib/               Regras de negócio, cliente Claude e analistas por tipo de pesquisa
src/styles/tokens.css  Tokens de design (fonte única do visual)
supabase/migrations/   Esquema do banco (nomes em português)
tests/                 Testes, inclusive de contrato entre o código e o esquema
docs/                  Guias de cada etapa e de publicação
```

## Documentação

- [Visual e tokens](DESIGN.md) e [produto](PRODUCT.md)
- [Questionário e IA](docs/QUESTIONARIO.md), [publicação e respostas](docs/PUBLICACAO.md), [resultados e análise](docs/RESULTADOS.md), [recompensas e cupons](docs/RECOMPENSAS.md)
- [Publicar na Vercel](docs/PUBLICAR_NA_VERCEL.md): checklist de segurança, variáveis e riscos conhecidos

## Segurança

O acesso anônimo ao banco é restrito a três funções (ver a pesquisa pública, enviar uma resposta e recuperar o próprio cupom), com limite de ritmo e de volume por pesquisa. As rotas de IA exigem login e limitam cada conta a 10 usos por hora. Detalhes e pendências em [docs/PUBLICAR_NA_VERCEL.md](docs/PUBLICAR_NA_VERCEL.md).
