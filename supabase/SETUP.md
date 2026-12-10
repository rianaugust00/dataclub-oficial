# Configurar o Supabase

As variáveis públicas estão em `.env.local` (ignorado pelo Git). Reinicie o Next.js após alterá-las. Nunca use uma chave secret ou service_role nas variáveis NEXT_PUBLIC.

## 1. Criar a tabela

No SQL Editor do projeto Supabase, execute uma vez o conteúdo de:

`supabase/migrations/202610010001_create_research.sql`

A migração cria a tabela pesquisas, valida os campos e habilita Row Level Security. Apenas o dono autenticado pode ler, criar ou editar sua pesquisa. Não concede acesso anônimo nem permite mudar o dono, status ou datas pelo cliente.

## 2. Configurar autenticação

Em Authentication:

- Habilite o provedor Email com cadastro por e-mail e senha. Mantenha a confirmação de e-mail habilitada.
- Em URL Configuration, use `http://localhost:3000` como Site URL durante o desenvolvimento.
- Adicione `http://localhost:3000/auth/callback**` à lista de Redirect URLs (inclui o parâmetro next).
- Use o template padrão de confirmação com `{{ .ConfirmationURL }}`. O callback implementado recebe o código PKCE.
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
