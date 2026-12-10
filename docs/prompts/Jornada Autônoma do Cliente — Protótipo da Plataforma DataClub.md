# Jornada Autônoma do Cliente — Protótipo da Plataforma DataClub

## 1. Objetivo do protótipo

O primeiro protótipo da plataforma deve permitir que um cliente consiga **criar, configurar, publicar e analisar uma pesquisa sem precisar falar diretamente com a equipe da DataClub**.

A plataforma atuará como um assistente durante toda a jornada, utilizando Inteligência Artificial para orientar a criação da pesquisa, construção do questionário, configuração da divulgação e interpretação dos resultados.

A experiência deverá seguir o princípio:

**Quero pesquisar → Configuro → IA cria → Eu reviso → Publico → Coleto respostas → Analiso → Desbloqueio resultados.**

---

# 2. Jornada geral

### Etapa 1 — Iniciar uma nova pesquisa

Na página inicial da plataforma, o usuário encontrará uma chamada principal:

**“Quero realizar uma pesquisa”**

Ao clicar, o usuário inicia o processo de criação.

Caso ainda não esteja autenticado, deverá:

- criar uma conta;
- entrar com sua conta existente;
- ou continuar inicialmente com um cadastro simplificado.

Após isso, uma nova pesquisa será criada com status:

**Rascunho**

---

# 3. Escolha do tipo de pesquisa

O sistema pergunta:

**“Que tipo de pesquisa você deseja realizar?”**

O usuário poderá escolher entre modelos predefinidos.

Exemplos:

- Pesquisa de satisfação;
- Pesquisa de mercado;
- Pesquisa de intenção de compra;
- Pesquisa de produto ou serviço;
- Pesquisa de marca;
- Pesquisa de evento;
- Pesquisa com clientes;
- Pesquisa com funcionários;
- Pesquisa personalizada.

Cada opção poderá conter uma pequena explicação.

Exemplo:

> **Pesquisa de Satisfação**  
> Descubra como seus clientes avaliam sua empresa, produto, atendimento ou serviço.

Também deverá existir a opção:

**“Não sei qual escolher”**

Nesse caso, a IA poderá ajudar o cliente a identificar o modelo mais adequado a partir de algumas perguntas.

---

# 4. Descrição da pesquisa

Depois de escolher o tipo, o usuário deverá responder algumas perguntas sobre seu objetivo.

Exemplo:

**O que você deseja descobrir com esta pesquisa?**

Campo aberto:

> “Quero entender por que alguns clientes deixaram de comprar na minha loja.”

A plataforma também poderá solicitar:

- nome da pesquisa;
- empresa ou projeto relacionado;
- objetivo principal;
- público que deverá responder;
- região da pesquisa;
- quantidade aproximada de respostas desejadas;
- informações importantes sobre o negócio;
- decisões que serão tomadas utilizando os resultados.

A IA poderá fazer perguntas adicionais caso perceba que faltam informações.

Exemplo:

> “Você informou que deseja entender por que clientes deixaram de comprar. Deseja investigar preço, atendimento, localização, qualidade dos produtos ou todos esses fatores?”

---

# 5. Geração do questionário pela IA

Depois de compreender o objetivo da pesquisa, a plataforma gera automaticamente uma primeira versão do questionário.

A IA deverá seguir a metodologia definida pela DataClub.

Para o primeiro protótipo, não é necessário necessariamente treinar um modelo próprio.

A metodologia pode ser implementada através de:

- instruções fixas para a IA;
- regras metodológicas;
- biblioteca de perguntas;
- modelos de questionários;
- limites definidos pela plataforma;
- exemplos de boas e más perguntas.

Posteriormente poderá ser utilizado um sistema mais avançado com base de conhecimento própria.

## Interface de construção

O usuário visualizará cada pergunta individualmente.

Exemplo:

**Pergunta 1**

> Com que frequência você compra em nossa loja?

Tipo:

- múltipla escolha.

Alternativas:

- Toda semana;
- Algumas vezes por mês;
- Uma vez por mês;
- Raramente;
- Esta foi minha primeira compra.

O usuário poderá:

- editar;
- excluir;
- duplicar;
- alterar a ordem;
- adicionar perguntas;
- alterar o tipo da pergunta;
- pedir uma nova versão à IA.

---

# 6. Assistente metodológico da IA

A IA não deverá apenas criar perguntas.

Ela deverá atuar como um **assistente metodológico durante a construção do questionário**.

Exemplo:

O usuário cria:

> “Você acha nosso atendimento excelente?”

A IA poderá alertar:

> Esta pergunta pode induzir o participante a uma resposta positiva. Uma alternativa mais neutra seria:  
> “Como você avalia nosso atendimento?”

Outro exemplo:

O usuário cria um questionário muito longo.

A plataforma poderá avisar:

> Seu questionário possui 32 perguntas e pode apresentar uma taxa maior de abandono. Recomendamos entre 10 e 15 perguntas para este objetivo.

A IA poderá verificar:

- perguntas tendenciosas;
- perguntas duplicadas;
- perguntas muito longas;
- perguntas com duas questões ao mesmo tempo;
- alternativas incompletas;
- excesso de perguntas abertas;
- escalas inconsistentes;
- questionário excessivamente longo;
- relação das perguntas com o objetivo declarado.

No final, poderá existir uma ação:

**“Revisar meu questionário com IA”**

---

# 7. Pré-visualização

Antes de continuar, o cliente deverá conseguir visualizar exatamente como a pesquisa aparecerá para os participantes.

Botão:

**Pré-visualizar pesquisa**

O sistema apresenta a pesquisa em formato mobile e desktop.

O cliente poderá realizar uma resposta de teste.

Essas respostas deverão ser marcadas como:

**Resposta de teste**

e não entrarão posteriormente na análise.

---

# 8. Configuração de recompensa

A plataforma perguntará:

**“Você deseja oferecer uma recompensa para quem responder sua pesquisa?”**

Opções:

- Não oferecer recompensa;
- Cupom;
- Voucher;
- Desconto;
- Código promocional.

Caso selecione recompensa, deverá configurar:

- nome da recompensa;
- descrição;
- estabelecimento;
- validade;
- quantidade disponível;
- regras de utilização.

Exemplo:

**10% de desconto na próxima compra**

Validade:

**31/12/2026**

---

# 9. Sistema de códigos de recompensa

Para o primeiro protótipo, a plataforma poderá trabalhar com códigos individuais.

O cliente poderá:

**Opção A — inserir/importar códigos**

Exemplo:

DATACLUB-A81X  
DATACLUB-B92K  
DATACLUB-C24Q

ou

**Opção B — deixar a plataforma gerar códigos automaticamente.**

Depois que o participante concluir a pesquisa, poderá receber:

> Obrigado por participar!

> Seu cupom é:

**DC-A81X93**

O sistema deverá registrar:

- código;
- pesquisa;
- data de geração;
- data de validade;
- status.

Status possíveis:

**Disponível → Entregue → Utilizado → Expirado**

---

# 10. Validação do cupom

Deverá existir uma página simples:

**Validar cupom**

O estabelecimento digita:

**DC-A81X93**

A plataforma consulta o código.

Se válido:

> ✅ Cupom válido  
> 10% de desconto  
> Validade: 31/12/2026

Botão:

**Utilizar cupom**

Depois de utilizado:

> ✅ Cupom utilizado com sucesso.

Se alguém tentar utilizar novamente:

> ❌ Este cupom já foi utilizado.

Esse mecanismo cria um controle simples da recompensa sem exigir inicialmente integrações com sistemas de caixa ou PDV.

---

# 11. Período da pesquisa

O cliente define:

**Data de início**

**Data de encerramento**

Também poderá escolher:

**Publicar imediatamente**

ou:

**Agendar publicação**

Exemplo:

Início: 05/10/2026 — 08:00  
Fim: 20/10/2026 — 23:59

O sistema apresenta:

> Sua pesquisa ficará disponível durante 15 dias.

---

# 12. Revisão antes da publicação

Antes da publicação, a plataforma apresenta um resumo.

### Pesquisa

**Pesquisa de satisfação — Loja XYZ**

### Questionário

12 perguntas

Tempo estimado:

**3 minutos**

### Período

05/10/2026 até 20/10/2026

### Meta

300 respostas

### Recompensa

10% de desconto

Botão:

**Publicar pesquisa**

---

# 13. Geração do link

Após a publicação, a plataforma gera automaticamente um link.

Exemplo:

**dataclub.com.br/p/8FJ29A**

Também poderá gerar:

- QR Code;
- link curto;
- botão para copiar;
- botão para compartilhar.

---

# 14. Divulgação pelo WhatsApp

Uma das principais ações deverá ser:

**Compartilhar no WhatsApp**

Antes do envio, a IA poderá criar automaticamente uma mensagem.

Exemplo:

> Olá! 👋  
> Queremos conhecer melhor a sua opinião.
>
> Criamos uma pesquisa rápida de aproximadamente 3 minutos.
>
> Ao finalizar, você receberá um cupom de 10% de desconto.
>
> Participe aqui:  
> [LINK]

O usuário poderá solicitar:

- Tornar mais informal;
- Tornar mais profissional;
- Encurtar;
- Criar outra versão.

No primeiro protótipo, o botão poderá simplesmente abrir o WhatsApp com a mensagem e o link preenchidos.

Não é necessário inicialmente desenvolver disparo automático.

---

# 15. Acompanhamento da pesquisa

Enquanto a pesquisa estiver ativa, o cliente poderá acessar:

**Minhas pesquisas → Pesquisa em andamento**

O painel deverá mostrar informações básicas:

### Respostas

142 / 300

### Progresso

47%

### Dias restantes

8 dias

### Hoje

18 novas respostas

### Taxa de conclusão

82%

Também poderão existir informações simples como:

- número de pessoas que abriram;
- número de respostas completas;
- número de respostas incompletas;
- quantidade de recompensas distribuídas.

Nesse momento, o objetivo não precisa ser fornecer toda a análise.

O foco é permitir que o cliente acompanhe a coleta.

---

# 16. Encerramento

A pesquisa poderá terminar de duas maneiras.

### Automaticamente

Quando chegar à data definida.

ou

### Manualmente

Botão:

**Encerrar pesquisa**

Antes de encerrar:

> Deseja realmente encerrar a pesquisa?
>
> Depois do encerramento, novas respostas não serão aceitas.

Depois disso:

**Status: Encerrada**

---

# 17. Análise automática dos dados

Após o encerramento, a plataforma inicia automaticamente a análise.

A IA deverá considerar:

- objetivo informado inicialmente;
- perguntas realizadas;
- respostas coletadas;
- distribuição das respostas;
- relações relevantes entre perguntas.

A análise poderá gerar:

- resumo executivo;
- principais resultados;
- principais problemas identificados;
- principais pontos positivos;
- padrões encontrados;
- diferenças entre grupos;
- respostas abertas resumidas;
- recomendações;
- gráficos.

---

# 18. Prévia gratuita dos resultados

Antes do pagamento, o usuário poderá visualizar uma pequena prévia.

Exemplo:

## Sua pesquisa foi concluída

**326 respostas coletadas**

A plataforma poderá apresentar gratuitamente:

- número de respostas;
- perfil básico da amostra;
- 2 ou 3 indicadores;
- alguns gráficos;
- uma pequena conclusão da IA.

Depois:

🔒 **Análise completa**

🔒 **Dashboard interativo**

🔒 **Relatório detalhado**

Botão:

**Desbloquear resultados**

---

# 19. Pagamento

O cliente escolhe a forma de pagamento.

Inicialmente:

- PIX;
- cartão.

Depois da confirmação:

**Resultados desbloqueados**

O acesso passa a incluir:

- Dashboard;
- Relatório;
- Insights da IA;
- gráficos;
- exportação dos resultados.

---

# 20. Dashboard

O dashboard deverá permitir que o cliente explore os resultados.

Exemplo:

### Visão geral

- Total de respostas;
- período da coleta;
- perfil dos respondentes.

### Indicadores

- satisfação;
- intenção de compra;
- recomendação;
- principais fatores positivos;
- principais fatores negativos.

### Filtros

Exemplo:

Sexo  
Idade  
Cidade  
Tipo de cliente

Quando o usuário aplica um filtro, todos os gráficos são atualizados.

---

# 21. Relatório automático

Além do dashboard, a plataforma deverá gerar um relatório estruturado.

Exemplo:

## 1. Objetivo da pesquisa

## 2. Metodologia

## 3. Perfil dos participantes

## 4. Principais resultados

## 5. Análises

## 6. Insights

## 7. Recomendações

## 8. Conclusão

O relatório poderá posteriormente ser exportado como PDF.

---

# 22. Jornada completa resumida

A jornada autônoma será:

**Home**

↓

**Quero realizar uma pesquisa**

↓

**Criar conta / Entrar**

↓

**Escolher tipo de pesquisa**

↓

**Descrever objetivo**

↓

**IA entende a necessidade**

↓

**IA gera questionário**

↓

**Cliente edita**

↓

**IA revisa metodologia**

↓

**Pré-visualização**

↓

**Configurar recompensa**

↓

**Configurar período**

↓

**Publicar**

↓

**Gerar link + QR Code**

↓

**Compartilhar / WhatsApp**

↓

**Coletar respostas**

↓

**Acompanhar coleta**

↓

**Encerrar pesquisa**

↓

**IA analisa respostas**

↓

**Mostrar prévia**

↓

**Pagamento**

↓

**Dashboard + relatório + insights**

---

# 23. Estados da pesquisa no sistema

Para organizar o desenvolvimento, toda pesquisa deverá possuir um status.

### RASCUNHO

Pesquisa criada, mas não configurada.

↓

### QUESTIONÁRIO

Questionário sendo construído.

↓

### CONFIGURAÇÃO

Definição de período, recompensa e divulgação.

↓

### AGENDADA

Pesquisa pronta, aguardando data de início.

↓

### ATIVA

Pesquisa recebendo respostas.

↓

### ENCERRADA

Coleta finalizada.

↓

### PROCESSANDO

Plataforma analisando os resultados.

↓

### ANÁLISE PRONTA

Resultados gerados, aguardando desbloqueio.

↓

### DESBLOQUEADA

Cliente realizou pagamento e possui acesso completo.

---

# 24. Telas necessárias para o primeiro protótipo

Para validar a experiência, o primeiro protótipo não precisa possuir dezenas de telas.

As principais são:

1. Landing Page;
2. Login/Cadastro;
3. Dashboard “Minhas Pesquisas”;
4. Escolha do tipo de pesquisa;
5. Descrição da pesquisa;
6. Questionário gerado pela IA;
7. Editor do questionário;
8. Configuração de recompensa;
9. Configuração de período;
10. Revisão e publicação;
11. Tela de compartilhamento;
12. Página pública da pesquisa;
13. Tela final do participante;
14. Validação de cupom;
15. Acompanhamento da coleta;
16. Resultado da pesquisa;
17. Paywall/pagamento;
18. Dashboard de resultados;
19. Relatório.

---

# 25. Escopo recomendado para o primeiro MVP

O primeiro MVP deve priorizar a validação da jornada e não a criação de toda a infraestrutura definitiva.

### Desenvolver

- cadastro/login;
- criação de pesquisa;
- escolha do modelo;
- descrição do objetivo;
- geração de questionário por IA;
- edição de perguntas;
- revisão pela IA;
- publicação;
- geração de link;
- formulário público;
- armazenamento das respostas;
- data de início/fim;
- sistema simples de recompensas;
- validação de cupom;
- acompanhamento do número de respostas;
- análise automática;
- dashboard básico;
- relatório;
- bloqueio dos resultados por pagamento.

### Pode esperar

- aplicativo mobile;
- disparos automáticos de WhatsApp;
- integrações com CRM;
- integrações com sistemas de caixa;
- treinamento de modelo próprio de IA;
- automações complexas;
- dashboards altamente personalizados;
- integração direta com dezenas de meios de pagamento;
- marketplace de respondentes;
- painel administrativo avançado.

O objetivo do primeiro protótipo é comprovar se o cliente consegue realizar sozinho o ciclo completo:

**criar → publicar → coletar → analisar → pagar.**

---

# 26. Princípio central de produto

Sempre que possível, a plataforma deverá evitar que o cliente encontre uma tela vazia.

Em vez de perguntar apenas:

**“Crie seu questionário.”**

A plataforma deve dizer:

**“Conte o que você quer descobrir e nós criamos o questionário para você.”**

Em vez de:

**“Escreva uma mensagem para divulgação.”**

A plataforma oferece:

**“Criamos esta mensagem para você. Deseja enviar pelo WhatsApp?”**

Em vez de:

**“Analise seus resultados.”**

A plataforma informa:

**“Encontramos 5 pontos importantes nos seus resultados.”**

Assim, a Inteligência Artificial deixa de ser apenas uma funcionalidade e passa a ser o elemento responsável por conduzir o cliente durante toda a experiência.

A principal proposta da jornada é fazer com que alguém que não entende de metodologia de pesquisa consiga chegar de uma ideia inicial até uma análise estruturada com o mínimo possível de intervenção humana.