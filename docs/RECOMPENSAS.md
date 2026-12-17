# Recompensas e cupons

## Ativar

No SQL Editor do Supabase, execute uma vez, depois das migrações anteriores:

`supabase/migrations/20261217150000_recompensas.sql`

Sem ela, o app continua funcionando como antes e a opção de recompensa aparece como indisponível.

## Como funciona

1. Na **Configuração**, escolha o tipo (cupom, voucher, desconto ou código promocional) e preencha nome, onde usar, validade e quantidade. Descrição e regras são opcionais.
2. A validade não pode terminar antes do fim da coleta. Depois de publicada, a recompensa não muda, como o resto da pesquisa.
3. O formulário público anuncia a recompensa. Cada resposta enviada recebe um código `DC-XXXXXXXX`, até acabar a quantidade. Depois disso, as respostas continuam sendo aceitas, sem cupom.
4. Reenviar a mesma submissão não gera outro cupom. Quem reabre o link no mesmo navegador vê o próprio código, inclusive após o encerramento.
5. No menu **Validar cupom**, o dono digita o código, confere a situação e clica em **Utilizar cupom**. Um código só é aceito uma vez.
6. A tela **Respostas** mostra cupons disponíveis, entregues e utilizados.

## Decisões e limites

- **Só o dono valida**, logado. Quem atende no balcão precisa usar essa conta; ainda não há usuários adicionais por estabelecimento.
- **Cupom não é ligado à resposta na interface nem na API:** o dono não lê a tabela `cupons`, só consulta por código. Assim, ao receber um cupom, não descobre o que aquela pessoa respondeu.
- **Uma pessoa pode responder mais de uma vez** (outro navegador ou janela anônima) e ganhar mais cupons, porque a pesquisa não identifica ninguém. A quantidade é o teto do prejuízo possível.
- **Excluir a pesquisa ou a conta apaga os cupons**, que deixam de ser validáveis. A tela avisa antes de excluir a pesquisa.
- O código não é enviado por e-mail nem SMS: a pessoa precisa anotar ou fotografar.
- Importar uma lista de códigos próprios ainda não existe; os códigos são sempre gerados pela plataforma.

## Testar após aplicar a migração

1. Crie uma pesquisa com um cupom de quantidade 1 e publique.
2. Responda em uma janela sem login: o código deve aparecer e continuar visível ao recarregar.
3. Responda em outra janela anônima: deve informar que os cupons acabaram.
4. Na conta do dono, valide o código, clique em **Utilizar cupom** e tente de novo: deve informar que já foi utilizado.
5. Em **Respostas**, confira: 0 disponíveis, 1 entregue, 1 utilizado.

Os testes em `tests/rewards.test.mjs` cobrem quantidade, reenvio, permissões, baixa única, validade vencida, cópia e exclusão em PostgreSQL local (PGlite).
