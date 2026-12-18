# Configurar o Supabase

As variáveis públicas estão em `.env.local` (ignorado pelo Git). Reinicie o Next.js após alterá-las. Nunca use uma chave secret ou service_role nas variáveis NEXT_PUBLIC.

## 1. Criar o banco

No SQL Editor do projeto Supabase, execute **as 9 migrações, uma por vez e nesta ordem** (a ordem do nome do arquivo):

| # | Arquivo | O que cria |
|---|---|---|
| 1 | `20261001000100_criar_pesquisas.sql` | Tabela `pesquisas`, RLS de dono e gatilho de atualização |
| 2 | `20261001170336_espaco_questionario.sql` | Briefing, perguntas, controle de revisão e a tabela `usos_ia` (limite e custo da IA) |
| 3 | `20261001180607_configuracao_pesquisa.sql` | Período, modo de início e meta |
| 4 | `20261005182742_publicacao_e_respostas.sql` | Publicação, link público, `respostas_pesquisa` e as funções de coleta |
| 5 | `20261005192340_exclusao_pesquisa.sql` | Exclusão de pesquisa (só depois de encerrada) |
| 6 | `20261005195916_analise_resultados.sql` | Tabela `analises_pesquisa` e as funções da análise por IA |
| 7 | `20261217000100_limite_de_respostas.sql` | Proteção da coleta pública: no máximo 120 respostas por minuto e 10.000 por pesquisa |
| 8 | `20261217120000_exclusao_conta.sql` | Exclusão da própria conta (LGPD): `excluir_conta` apaga só a conta de quem chama, com frase de confirmação, e leva tudo junto em cascata |
| 9 | `20261217150000_recompensas.sql` | Recompensas: colunas `recompensa_*`, tabela `cupons` e as funções de cupom |

Execute em um projeto **vazio**. As migrações 1 a 6 descrevem o estado final do banco e não são incrementais sobre versões anteriores com nomes em inglês. Da 7 em diante são incrementais: em um projeto que já tem as 6 primeiras, rode só as que faltam. Não use um projeto que já recebeu as migrações com os nomes antigos em inglês (`research_responses`, `publish_research`...): crie outro ou apague as tabelas e funções antes.

Depois de aplicar, rode os Security Advisors (painel do Supabase, ou `supabase db advisors` na CLI) e corrija qualquer alerta.

### Projeto ligado ao GitHub

Com **Deploy to production** ligado (Settings → Integrations), o Supabase aplica as migrações novas quando elas chegam à `main`. Nesse caso, não as execute à mão no SQL Editor: a integração se guia pela tabela `supabase_migrations.schema_migrations` e tentaria aplicá-las de novo. Se alguma for executada à mão, registre a versão dela nessa tabela.

### Mapa do esquema

Todos os nomes de tabelas, colunas, funções e valores de status estão em **português**. Ficam em inglês apenas os códigos de erro das funções (`published_locked`, `stale_revision`...), que o app traduz para o usuário, e as chaves dentro dos JSON (`questions`, `title`, `options`...), que fazem parte do contrato com o app e com a IA.

| Tabela | Papel |
|---|---|
| `pesquisas` | Briefing, perguntas (`perguntas`, JSON), configuração, estado de publicação e `revisao` (controle de edições simultâneas). Dono em `usuario_id`. |
| `respostas_pesquisa` | Uma linha por envio; `envio_id` evita duplicar a mesma submissão. Respostas em `respostas` (JSON). |
| `analises_pesquisa` | Uma análise por pesquisa (`gerando`, `pronta` ou `falhou`), com relatório, evidências e cobertura. |
| `cupons` | Um código por resposta com recompensa. Sem leitura direta: o acesso é só pelas funções. |
| `usos_ia` | Cada uso de IA (`geracao`, `revisao`, `analise`) com modelo e tokens. Serve de limite (10 por hora por conta) e de controle de custo. |

Funções chamadas pelo app: `publicar_pesquisa`, `encerrar_pesquisa`, `duplicar_pesquisa`, `excluir_pesquisa`, `resultados_pesquisa`, `iniciar_analise`, `concluir_analise`, `consultar_cupom`, `utilizar_cupom`, `resumo_cupons` (donos autenticados) e `pesquisa_publica`, `enviar_resposta`, `cupom_do_envio` (acesso anônimo com o token público). A lógica fica no esquema `dataclub_private`, com wrappers finos no `public`.

Estados da pesquisa: `rascunho` → `questionario` → `configuracao` → `publicada`. Depois de publicada, nenhum campo muda (só o encerramento), e a exclusão exige encerramento antes.

### Exclusão de conta

Apagar um usuário em `auth.users` remove em cascata suas pesquisas, respostas, análises e registros de uso, inclusive uma coleta ainda em andamento. O app não tem a chave `service_role`; por isso, a exclusão de conta feita pelo próprio usuário precisa de um passo no servidor com essa chave (ou o painel do Supabase) e ainda não existe como tela.

### Custo da IA

```sql
select tipo, modelo, count(*) usos, sum(tokens_entrada) entrada, sum(tokens_saida) saida
from public.usos_ia where criado_em > now() - interval '30 days' group by 1, 2;
```

(Rode como administrador no SQL Editor; usuários comuns só enxergam os próprios registros.)

## 2. Configurar autenticação

Em Authentication:

- Habilite o provedor Email com cadastro por e-mail e senha. Mantenha a confirmação de e-mail habilitada.
- Em URL Configuration, use `http://localhost:3000` como Site URL durante o desenvolvimento.
- Adicione `http://localhost:3000/auth/callback**` à lista de Redirect URLs (inclui o parâmetro next). A confirmação de cadastro e a recuperação de senha usam esse endereço.
- Use os templates padrão de confirmação e de redefinição de senha, com `{{ .ConfirmationURL }}`. O callback implementado recebe o código PKCE.
- Em produção, configure o domínio real como Site URL, adicione seu callback HTTPS e configure um provedor SMTP para entregar os e-mails.

O fluxo PKCE e o rascunho local exigem que o link de confirmação seja aberto no mesmo navegador em que o cadastro começou. Se confirmar em outro navegador, volte ao original e entre com e-mail e senha; o rascunho permanece nele.

O serviço padrão de e-mail do Supabase possui restrições de destinatário e envio; configure SMTP para cadastros de usuários externos.

## 3. Conferir o fluxo

1. Execute `npm.cmd run dev`.
2. Na landing, escolha uma pesquisa, preencha o objetivo e clique em Salvar e continuar.
3. Crie sua conta e confirme o e-mail no mesmo navegador.
4. Confira se a pesquisa aparece em /pesquisas e se o objetivo foi preservado.
5. Edite e salve o objetivo; recarregue a página para confirmar a persistência.
6. Saia da conta. Acesse /pesquisas diretamente: deve ir para /login.
7. Com outra conta, confira que a pesquisa anterior não aparece e que seu endereço retorna 404.
8. Repita o salvamento do mesmo rascunho: não deve criar duplicatas.

Os exemplos antigos em /projetos continuam públicos e contêm somente dados de demonstração. Pesquisas reais ficam exclusivamente em /pesquisas, com autenticação no servidor e RLS no banco.

Para ativar a preparação completa, o editor e a configuração, siga [a segunda etapa](../docs/QUESTIONARIO.md). Para publicação e coleta, aplique a migração e siga os testes em [Publicação e respostas](../docs/PUBLICACAO.md). Pagamentos ainda não foram implementados.

Referências:
- https://supabase.com/docs/guides/auth/server-side/creating-a-client
- https://supabase.com/docs/guides/auth/passwords
