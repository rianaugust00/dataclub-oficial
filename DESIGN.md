# Design System: DataClub

Fonte dos valores: `src/styles/tokens.css`. Mapeados para o Tailwind em `src/app/globals.css` (`@theme`). Vale para a landing e para a plataforma.

## Cena

Uma dona de café abre o notebook no balcão, no meio da tarde, com uma dúvida sobre os clientes. Luz do dia, pouco tempo, quer se sentir capaz. Por isso o tema é **claro**, nunca um painel escuro de "sala de controle" (anti-referência do `PRODUCT.md`).

## Cores

| Token | Uso |
|---|---|
| `--bg` | Papel. Fundo de todas as páginas. |
| `--card` | Cartões sobre o papel (branco). |
| `--surface` | Campos de formulário, chips e superfícies apagadas. |
| `--line`, `--line-strong` | Bordas e divisórias; a forte aparece em hover. |
| `--ink`, `--ink-2` | Texto principal e secundário. |
| `--brand`, `--brand-hover`, `--brand-soft` | Azul do logo. É a cor comprometida: ação, foco, seleção. |
| `--brand-deep`, `--on-deep` | Faixas azul-profundo para resumos e momentos de ênfase. |
| `--mark` | Marca-texto lima: sinal de "achado", destaque, passo numerado. Nunca como fundo largo. |
| `--pen`, `--pen-soft` | Vermelho de caneta: erro e correção. |
| `--ok`, `--warn` (+ `-soft`) | Confirmação e atenção. |

## Tipografia

- **Funnel Display** (`--font-display`): títulos, números grandes e a marca. Peso 600–700, `letter-spacing` levemente negativo.
- **Atkinson Hyperlegible Next** (`--font-text`): texto corrido e interface. Alta legibilidade para quem lê com pressa.
- As fontes são carregadas em `src/app/layout.tsx`, valendo para todo o app.

## Componentes

- **Botão primário:** pílula azul (`.primary`), texto branco, 48px de altura.
- **Botão secundário:** pílula com contorno de tinta (`.ghost`, `.outline`); inverte no hover.
- **Campos:** fundo `--surface`, borda interna de 1px; no foco ficam brancos com contorno azul de 2px. Erro: contorno `--pen`.
- **Chips:** pílulas; a selecionada fica em tinta.
- **Cartões:** `--card`, borda `--line`, raio 14px, sem sombra.
- **Marca-texto (`.mark`):** realce lima sob a palavra-chave de um título, no máximo um por tela.
- **Foco:** contorno azul de 3px em tudo que é interativo.

## Regras

1. Azul para agir, lima para destacar o achado, vermelho de caneta para corrigir. Cada cor tem um papel só.
2. Profundidade vem de bordas e de cartões brancos sobre o papel, não de sombras ou desfoque.
3. Nada de gradientes, brilho neon ou glassmorphism.
4. Toda tela nova usa os tokens; cor literal em componente é um erro.
5. Alvos de toque com no mínimo 44px; respeitar `prefers-reduced-motion`.

## Onde ficam os estilos

- `src/styles/tokens.css`: tokens (fonte da verdade).
- `src/components/forms.module.css`: autenticação, estrutura da plataforma, lista de pesquisas, botões e campos.
- `src/app/pesquisas/[id]/workspace.module.css`: editor, configuração, publicação, respostas e resultados.
- `src/app/(marketing)/_components/landing.module.css`: apenas o que é específico da landing.
