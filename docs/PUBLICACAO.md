# Publicação e coleta de respostas

## Ativar

No SQL Editor do projeto Supabase, execute uma vez o conteúdo de:

`supabase/migrations/20261005182742_publicacao_e_respostas.sql`

As três migrações anteriores devem estar aplicadas. Esta migração preserva rascunhos e questionários existentes. Não publica nenhuma pesquisa automaticamente.

Atualize a aplicação. O fluxo é:

**Questionário → Configuração → Revisar e publicar → confirmar bloqueio → Respostas.**

Não é necessária chave `service_role`. O servidor usa a sessão do dono para publicar, encerrar e duplicar; a coleta usa somente a chave pública e funções com acesso limitado.

## Comportamento

- Revisão final exibe as perguntas, público, período, meta e ausência de recompensa.
- Publicar verifica a revisão salva: uma alteração em outra aba exige nova revisão.
- Após publicação, nenhum campo da pesquisa pode ser alterado. O bloqueio vale também para pesquisa agendada e encerrada e é aplicado no banco, além da aplicação.
- Link público: `/p/<token aleatório>`. Nome e perguntas são exibidos; objetivo interno, contexto, decisões e dono não são expostos.
- Durante agendamento ou após encerramento, o formulário fica indisponível. O banco verifica os horários em cada envio, sem depender de cron ou de uma visita ao painel.
- O participante não precisa criar conta. Pode responder escolha única, múltipla escolha, escala de 1 a 5 e texto de até 2.000 caracteres.
- Respostas incompletas não são gravadas. Perguntas obrigatórias, opções permitidas, IDs desconhecidos e tipos são validados no banco.
- Um identificador de envio impede duplicar a mesma submissão após falha de conexão. Ele é mantido no navegador quando o armazenamento está disponível. Isso não comprova a identidade nem garante uma única resposta por pessoa; não há CAPTCHA ou proteção completa contra automação nesta entrega.
- A prévia usa os mesmos campos do formulário público, mas nunca envia respostas reais.
- A meta é um indicador: não encerra automaticamente a coleta.
- Encerramento manual é definitivo, preserva respostas e bloqueia novos envios. Retentativas de envios já registrados podem receber o mesmo comprovante após o encerramento.
- Duplicar cria outro rascunho editável com perguntas e briefing, sem respostas, link, publicação ou datas. A original permanece intacta.

## Divulgação

Na tela **Respostas**, enquanto a coleta não estiver encerrada:

- **WhatsApp:** mensagem sugerida e editável, com o tempo estimado de resposta. O botão abre o WhatsApp com o texto e o link preenchidos; o DataClub não envia nada sozinho nem recebe contatos.
- **QR Code:** gerado no próprio navegador, sem serviço externo, com download em PNG para impressão.
- Em endereço local (`localhost` ou rede interna), a tela avisa que o link não abre para quem está fora.

## Onde acompanhar

### Exclusão em Minhas pesquisas

Para habilitar a opção, execute também `supabase/migrations/20261005192340_exclusao_pesquisa.sql` no SQL Editor, após a migração de publicação.

Cada cartão em `/pesquisas` tem a opção **Excluir pesquisa**, separada do link para abrir o conteúdo. Rascunhos e pesquisas encerradas podem ser excluídos, sempre com confirmação explícita. A exclusão é permanente e remove também todas as respostas da pesquisa. A exclusão não foi executada sobre nenhum dado remoto durante o desenvolvimento.

Pesquisas em andamento ou agendadas exibem um alerta e um link para abrir a tela de acompanhamento e encerrar primeiro. O banco repete essa verificação com bloqueio da linha, impedindo exclusão por uma aba desatualizada ou chamada direta. Pesquisas encerradas automaticamente pelo prazo também podem ser excluídas. Somente o dono pode executar a operação; não há permissão direta de DELETE nas tabelas.

Testes adicionais: `tests/delete-research.test.mjs` e os casos de exclusão em `tests/publication-database.test.mjs`.

**Minhas pesquisas → pesquisa publicada → Respostas.**

- Total, meta, status e período; botão para atualizar a coleta.
- Link para copiar ou abrir.
- Resumo por pergunta calculado sobre todas as respostas no banco, não apenas a página atual. Os percentuais usam o número de participantes que responderam à pergunta; múltipla escolha pode somar mais de 100%.
- Respostas individuais, com textos completos e data, em páginas de 20 registros. Somente o dono pode acessá-las.
- Status Agendada / Em andamento / Encerrada derivado das datas do registro publicado. O status persistido `publicada` indica imutabilidade.

## Testar após aplicar a migração

1. Com uma conta, prepare uma pesquisa sem recompensa, configure um encerramento futuro e publique após revisar.
2. Copie o link, abra em janela sem login e responda às perguntas. Atualize Respostas na conta do dono.
3. Confira contagens, percentuais e conteúdo da resposta individual.
4. Tente abrir o editor pelo endereço antigo: deve ir para Respostas. Uma aba antiga também deve falhar ao salvar.
5. Com outra conta, tente acessar o endereço da área de Respostas: deve retornar 404.
6. Encerre a coleta; tente enviar por uma aba pública já aberta. O servidor deve rejeitar. Abrir o link novamente deve mostrar o encerramento.
7. Duplique a pesquisa: a cópia deve ser editável, ter zero respostas e exigir novo período.
8. Publique outra pesquisa agendada: o formulário deve ficar fechado até o início escolhido.

Para compartilhar com pessoas fora da sua rede, use uma aplicação hospedada em domínio público com HTTPS. Um link `localhost` só funciona no próprio computador. Esta entrega não publica o site em um provedor de hospedagem.

## Verificação desta entrega

Build de produção, lint e TypeScript; testes locais com PostgreSQL em memória (PGlite), sem alterações no Supabase remoto. Testes cobrem publicação, permissões, bloqueio de edição, duplicação, datas, respostas válidas/inválidas, retentativas idempotentes, consulta privada e agregação além de uma página.

Testes específicos:

```powershell
node --experimental-strip-types --test --test-isolation=none tests/publication.test.mjs tests/publication-database.test.mjs tests/public-response-route.test.mjs
```

As funções privilegiadas ficam no schema `dataclub_private`, com `search_path` vazio e permissões explícitas. Não exponha esse schema na Data API. As operações administrativas verificam `auth.uid()` e propriedade; as funções públicas anônimas permitem apenas uma projeção pública e inserção validada, sem conceder leitura geral nem escrita direta nas tabelas.

O Supabase Advisors foi tentado, mas a CLI não dispõe de `SUPABASE_ACCESS_TOKEN`. Após aplicar a migração, execute os Security Advisors no painel. Não houve navegador disponível nesta sessão para verificação visual. A ativação e o teste com contas reais permanecem necessários.

Resultados e análise por IA estão disponíveis conforme [ativação e teste](RESULTADOS.md). Recompensas, pagamento e exportação seguem para entregas futuras.
