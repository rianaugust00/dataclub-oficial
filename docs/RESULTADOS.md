# Resultados e análise por IA

## Ativar

Execute no SQL Editor do Supabase o arquivo `supabase/migrations/20261005195916_analise_resultados.sql`, depois das migrações anteriores. A migração ainda não foi aplicada ao projeto remoto nesta entrega.

A integração usa a `ANTHROPIC_API_KEY` configurada no servidor. O modelo segue `ANTHROPIC_ANALYSIS_MODEL`, depois `ANTHROPIC_MODEL`, com padrão `claude-opus-5-5`. A análise usa o analista sênior do tipo da pesquisa (veja [Preparação e questionário](QUESTIONARIO.md)); Personalizada usa o analista genérico. Não é necessária chave service_role.

## Testar com a Café Aurora

1. Abra a pesquisa em **Minhas pesquisas** e encerre a coleta quando terminar os envios de teste. O encerramento é definitivo.
2. Em **Respostas**, clique em **Ver resultados e análise por IA**.
3. Confira totais, percentuais e médias calculados no banco sobre todas as respostas.
4. Marque que os dados são fictícios. Se desejar analisar os comentários, habilite também o envio das respostas abertas.
5. Clique em **Gerar análise com IA**. Confira resumo, achados, temas, hipóteses de ação, evidências e limitações.
6. Atualize a página: a análise salva deve reaparecer sem uma nova geração.

## Relatório

Com a coleta encerrada, **Resultados → Relatório em PDF** monta um documento em oito seções: objetivo, metodologia, perfil dos participantes, principais resultados, análises, insights das respostas abertas, recomendações e conclusão. As seções 5 a 8 vêm da análise por IA já salva (sem nova chamada); sem ela, o relatório avisa. Os comentários originais não são reproduzidos. O PDF é gerado pela impressão do navegador (**Salvar em PDF / Imprimir**).

## Comportamento e limites

- Somente o dono acessa resultados e análises. A geração exige pesquisa encerrada e pelo menos uma resposta.
- Indicadores são calculados sem IA. Percentuais usam quem respondeu à pergunta; múltipla escolha pode ultrapassar 100%. Amostras abaixo de 30 respostas recebem aviso exploratório, sem promessa de representatividade.
- A IA recebe objetivo, decisões, perguntas e indicadores. Respostas abertas são opcionais e vêm desabilitadas. A filtragem de e-mails, telefones e outros padrões não garante anonimização completa; revise o conteúdo antes de permitir o envio.
- Todos os indicadores entram no cálculo. Para textos, são consultadas as primeiras 200 respostas em ordem cronológica, com até 100 trechos de 1.000 caracteres e 40.000 caracteres no conjunto. Essa seleção não é aleatória; a cobertura é informada na tela.
- O formato da resposta e os identificadores das evidências são validados. Isso não garante correção de toda interpretação: revise a análise antes de tomar decisões.
- A análise pronta é reutilizada. Esta versão não oferece regeneração ou alteração posterior das opções. Chamadas simultâneas não iniciam outra geração; tentativas interrompidas podem ser refeitas após três minutos.
- Geração de questionários e análises compartilham o limite de dez tentativas por hora por usuário. Falhas podem consumir uma tentativa e custos do provedor.
- A tabela tem leitura restrita por RLS, sem escrita direta pelo cliente. Funções verificam dono e identificador da execução. Excluir uma pesquisa encerrada remove também sua análise.
- Não inclui pagamento nem treinamento de modelo.

## Validação

45 testes locais passaram, incluindo permissões, persistência, concorrência, recuperação de falhas e reutilização. Build de produção, lint e TypeScript também passaram. A troca do provedor para o Claude foi validada apenas com testes simulados: ainda falta uma chamada real com uma `ANTHROPIC_API_KEY`, que não estava disponível no ambiente de desenvolvimento.

A migração e o fluxo com as respostas reais da conta ainda precisam ser verificados no Supabase remoto. A CLI não possui credencial administrativa disponível para aplicar a migração ou executar Advisors. Não houve verificação visual em navegador nesta sessão.
