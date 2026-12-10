# Front-end DataClub

Base visual em Next.js 15, React, TypeScript e Tailwind CSS v4.
Inclui landing, entrada da demo, lista e detalhes de projetos com dados locais.
Inclui integração com Supabase Auth e persistência de rascunhos de pesquisas. Os projetos de demonstração continuam usando dados locais.

## Iniciar um novo projeto

1. Extraia este ZIP em uma pasta vazia.
2. Instale Node.js 20 ou superior.
3. Execute `npm install`.
4. Execute `npm run dev` e abra http://localhost:3000.

Configure as variáveis em .env.local e execute a migração do banco conforme [supabase/SETUP.md](supabase/SETUP.md).

Preparação, editor de perguntas e geração por IA: [configuração e testes](docs/QUESTIONARIO.md).

Publicação, formulário público e acompanhamento das respostas: [ativação e validação](docs/PUBLICACAO.md).

Resultados e análise por IA: [ativação e teste](docs/RESULTADOS.md).

## Personalizar

- Troque o nome em package.json e os metadados em src/app/layout.tsx.
- Edite a landing em src/app/(marketing)/_components/LandingClient.tsx.
- Substitua logo, textos, contatos e links da DataClub pela sua marca.
- Ajuste cores e fontes em src/styles/tokens.css e src/app/layout.tsx.
- Edite os exemplos em src/modules/projects/demo.ts.
- Os componentes reutilizaveis ficam em src/components/ui/.

Rotas: /, /login, /projetos e /projetos/projeto-exemplo.
A rota /login autentica usuários; /cadastro cria contas. Pesquisas reais ficam em /pesquisas. /projetos permanece uma demonstração pública.

Comandos: npm run lint, npm run build, npm start.
O projeto conserva o framework Next.js; nao e um pacote de HTML puro.
