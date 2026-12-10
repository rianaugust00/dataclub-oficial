# Preparação e questionário — primeira entrega

## Ativação

1. No SQL Editor do Supabase, execute **uma vez**, após a migração inicial:
   `supabase/migrations/20261001170336_research_questionnaire_workspace.sql`.
   A migração preserva os rascunhos e acrescenta preparação, perguntas, revisão e limite de geração.
2. Reinicie o Next.js com `npm.cmd run dev`.
3. Para habilitar IA, configure em `.env.local`:

```env
OPENAI_API_KEY=sua_chave_privada
OPENAI_MODEL=gpt-4.1-mini-2025-04-14
```

A chave fica apenas no servidor. Não use prefixo NEXT_PUBLIC. O provedor configurado nesta entrega é OpenAI via Responses API; o modelo pode ser alterado por variável desde que suporte o schema utilizado.

Sem chave, o editor, o modelo inicial de satisfação e a prévia funcionam. A geração não é simulada e o botão fica indisponível.

## O que foi entregue

- Objetivo: nome, tipo, objetivo, público, empresa, região, meta, contexto e decisões.
- Questionário: escolha única, múltipla escolha, escala de 1 a 5 e resposta aberta.
- Inclusão, edição, duplicação, exclusão com desfazer e reordenação por botões acessíveis.
- Salvamento automático após pausa de 1,2 s; salvar manualmente; cópia local por conta/pesquisa.
- Controle de revisão no banco: uma aba antiga não sobrescreve a mais recente.
- Prévia desktop/celular. Respostas de teste são mantidas só na prévia, nunca enviadas ao banco.
- Revisão simples por regras (duplicação, comprimento, viés explícito, excesso de abertas).
- Geração real com JSON Schema, validação adicional, timeout e limite persistente de 10 tentativas por hora por conta. Falhas do provedor também consomem uma tentativa. Registros de uso não podem ser apagados pelo cliente.

As perguntas ficam em um array JSONB ordenado no registro da pesquisa. Briefing e questionário são salvos em uma única atualização atômica. O modelo simplifica o protótipo e pode ser normalizado ao implementar coleta e versões publicadas.

## Metodologia inicial — sujeita à validação da DataClub

As instruções estão em `src/lib/questionnaire-ai.ts`. São regras provisórias, não uma metodologia certificada:

- Gerar de 8 a 12 perguntas ligadas ao objetivo e ao público.
- Uma ideia por pergunta, linguagem neutra e nenhuma informação de negócio inventada.
- Alternativas claras, sem repetições; outro/não se aplica quando necessário.
- Escalas consistentes de 1 a 5, com extremos explicados no enunciado.
- No máximo duas perguntas abertas, opcionais.
- Não solicitar dados pessoais identificáveis ou sensíveis por padrão.
- Usuário revisa as sugestões antes de qualquer publicação.

O botão “Usar modelo de satisfação” aplica quatro perguntas fixas e é identificado como modelo, não como geração de IA. Deve ser adaptado para outros tipos de pesquisa.

## Verificação

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
node --experimental-strip-types --test --test-isolation=none tests/auth-flow.test.mjs tests/questionnaire.test.mjs tests/questionnaire-ai.test.mjs tests/research-database.test.mjs tests/research-configuration.test.mjs tests/workspace-actions.test.mjs tests/request-origin.test.mjs
npm.cmd run build
```

Os testes usam Node 24 e PostgreSQL em memória (PGlite); não alteram o projeto remoto nem fazem chamadas pagas de IA. Cobrem migrações, acesso anônimo, isolamento entre contas, revisão concorrente, limite de geração, validação e erros do provedor.

Após aplicar a migração, valide com duas contas reais:

1. Abra um rascunho existente, complete nome e público, avance.
2. Aplique o modelo, altere alternativas, duplique, mova e exclua perguntas.
3. Confira “Tudo salvo na sua conta”, recarregue e confirme conteúdo e ordem.
4. Abra duas abas, altere na primeira e depois na segunda. A segunda deve sinalizar conflito.
5. Teste a prévia; nenhuma resposta deve ser criada.
6. Na segunda conta, tente abrir o endereço da primeira: deve retornar 404.
7. Com a chave configurada, gere perguntas e teste erro de rede sem perder as anteriores.

Não foi aplicada migração remota nem executado Supabase Advisors nesta entrega: a sessão dispõe apenas da chave pública, sem CLI autenticada ou acesso SQL administrativo. A confirmação da geração real exige uma chave de API.

## Configuração — segunda entrega

Para habilitar esta etapa, execute no SQL Editor do Supabase, após as duas migrações anteriores:

`supabase/migrations/20261001180607_research_configuration.sql`

Depois, atualize a página. Sem a migração, objetivo, edição e geração continuam disponíveis; a configuração permanece desabilitada com uma orientação na tela.

- “Salvar e continuar” valida o questionário, salva e abre Configuração, mesmo quando não existem alterações pendentes.
- Início após a publicação ou data escolhida; encerramento; meta opcional compartilhada com o briefing.
- Datas na interface em UTC−03:00; armazenamento como instantes UTC no banco.
- Configuração parcial pode ser salva automaticamente. “Salvar configuração” exige um período futuro válido e confirma o salvamento, sem publicar.
- Participação sem recompensa. Nenhum código ou cupom é emitido nesta entrega.
- Retomar em “Minhas pesquisas” restaura a etapa, período, meta e perguntas.
- Uma atualização de dados do servidor não repete a recuperação do rascunho local durante o salvamento.

Validação manual após a migração:

1. Abra um questionário válido e clique em “Salvar e continuar”.
2. Escolha início após publicação, preencha encerramento futuro e meta; salve.
3. Recarregue e confira os campos. Volte ao questionário e confirme as perguntas.
4. Escolha uma data de início; teste encerramento anterior/igual e datas passadas.
5. Corrija o período, salve e abra novamente por “Minhas pesquisas”.
6. Confira com outra conta que a pesquisa continua inacessível.

Os testes `tests/research-configuration.test.mjs` e `tests/research-database.test.mjs` verificam conversão de horários, datas, persistência, migração e permissões em PostgreSQL local em memória. A migração remota e o Supabase Advisors não foram executados nesta entrega. Não havia navegador disponível para verificação visual.

## Próximas etapas

Publicação e coleta foram implementadas na entrega seguinte: veja [Publicação e respostas](PUBLICACAO.md) para aplicar a migração e ativar o fluxo. Apenas configurar uma data não publica a pesquisa; há uma revisão e confirmação final. Revisão metodológica pela IA, recompensas, análise aprofundada e pagamento permanecem para próximas entregas.

Referências:
- https://developers.openai.com/api/docs/guides/structured-outputs
- https://supabase.com/docs/guides/database/postgres/row-level-security
