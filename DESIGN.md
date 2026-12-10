---
name: DataClub
description: Plataforma de inteligência estratégica — painel de bordo para decisões baseadas em dados.
colors:
  base: "#ffffff"
  abyssal-navy: "#0a0f1e"
  navy-mid: "#111827"
  navy-light: "#0d1f3c"
  cryo-cyan: "#00d4ff"
  signal-blue: "#0066ff"
  warm-amber: "#f5a623"
  gray-light: "#c8d4e8"
  gray-mid: "#7a8fa8"
  positive: "#38ef7d"
  negative: "#ff6b6b"
  shadow: "rgba(0,0,0,0.3)"
  brand-whatsapp: "#25d366"
typography:
  display:
    fontFamily: "Syne, sans-serif"
    fontSize: "clamp(2.75rem, 7vw, 5rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Syne, sans-serif"
    fontSize: "clamp(1.75rem, 3vw, 2.5rem)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Syne, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "normal"
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 300
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.125em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "10px"
  pill: "100px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  "2xl": "48px"
  section: "80px"
components:
  button-primary:
    backgroundColor: "{colors.cryo-cyan}"
    textColor: "#0a0f1e"
    rounded: "{rounded.lg}"
    padding: "14px 32px"
    typography: "{typography.label}"
  button-primary-hover:
    backgroundColor: "{colors.signal-blue}"
    textColor: "#ffffff"
  button-outline:
    backgroundColor: "transparent"
    textColor: "#ffffff"
    rounded: "{rounded.lg}"
    padding: "14px 32px"
    typography: "{typography.label}"
  button-outline-hover:
    backgroundColor: "rgba(0,212,255,0.08)"
    textColor: "{colors.cryo-cyan}"
  card-tonal:
    backgroundColor: "{colors.navy-mid}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "24px"
  chip-client:
    backgroundColor: "rgba(255,255,255,0.04)"
    textColor: "rgba(255,255,255,0.6)"
    rounded: "{rounded.pill}"
    padding: "8px 20px"
    typography: "{typography.body}"
  cta-link:
    backgroundColor: "transparent"
    textColor: "{colors.cryo-cyan}"
    rounded: "{rounded.pill}"
    padding: "0"
    typography: "{typography.label}"
---

# Design System: DataClub

## 1. Overview

**Creative North Star: "The Instrument Panel"**

O DataClub é um painel de bordo. Não arte, não decoração — instrumento. Cada pixel existe para que um decisor, em 30 segundos de varredura, leia o que importa e aja. A estética vem do rigor aeronáutico: tipografia condensada com hierarquia implacável, escala tonal sobre o abyssal navy, ciano criogênico reservado para o que está "vivo" — botão, link, indicador em estado ativo. Reproduz no navegador a confiança que um cockpit transmite antes do voo: informação calibrada, nada supérfluo, nada tremendo.

A doutrina move o sistema de glassmorphism decorativo (estado atual, herdado) para **tonal layering**: a profundidade vem da escala tonal sobre o navy, não de blur e glow constantes. O brilho ciano sobrevive apenas como **feedback de estado** — hover, focus, sinal de vida — e nunca como adorno. É a restrição que distingue "tech sofisticado" de "tech genérico".

Explicitamente rejeita: SaaS de gradiente roxo/rosa e glassmorphism decorativo com "boost your productivity"; institucional ultrapassado de parallax cafona; dashboard Bootstrap de cards brancos sem identidade — as anti-referências do PRODUCT.md, repetidas aqui na seção Do's e Don'ts.

**Key Characteristics:**
- Dark-first sobre abyssal navy; camadas tonais, não sombras
- Ciano criogênico como única voz de acento, sempre ligada a interação
- Tipografia Syne (display/headline) + DM Sans (body), peso 300 por defeito
- Tátil e confiante: botões com peso visual claro, confirmam a ação
- "Datos como protagonista" — o número vive; o UI serve

## 2. Colors

Uma paleta de cockpit: três camadas de navy carregam a profundidade, um único ciano carrega a atenção.

### Primary
- **Cryo Cyan** (#00d4ff): a única voz de acento. Reservada para CTA primário, link ativo, indicador de estado "vivo", foco. Nunca decorativa, nunca em fundo largo.
- **Signal Blue** (#0066ff): parceiro do ciano em gradientes de CTA (135°, cryo→signal) e em estados hover de primário. Acento secundário, não protagonista.

### Secondary
- **Warm Amber** (#f5a623): sinal de atenção isolado — alerta de médio nível, estrelas de rating, indicador de watch. Uso raro; competiria com o ciano se fosse frequente.

### Tertiary (estados semânticos)
- **Positive** (#38ef7d): variação positiva em dados (delta +, indicador verde). Aparece no número, nunca no chrome.
- **Negative** (#ff6b6b): variação negativa. Mesma regra.

### Neutral
- **Abyssal Navy** (#0a0f1e): o background absoluto. A profundidade do abismo.
- **Navy Mid** (#111827): camada base de superfícies — cards, painéis, seções.
- **Navy Light** (#0d1f3c): superfície elevada/destaque dentro do tonal layering. Único tom de "subir" permitido.
- **Gray Light** (#c8d4e8): texto de body sobre navy, com contraste WCAG AA sobre abyssal.
- **Gray Mid** (#7a8fa8): texto secundário, labels de eixo, meta. Não cai abaixo de 4.5:1 sobre abyssal.

### Named Rules
**The One Voice Rule.** Cryo Cyan aparece em no máximo 10% de qualquer tela. Sua raridade é o ponto — é o sinal de status do sistema, não enfeite.
**The Glass Sunset Rule.** `.glass`, `.glass-card` e `backdrop-filter: blur()` decorativo estão em retirada. Profundidade vem da escala tonal (abyssal → mid → light). O blur sobrevive somente como励or de feedback transitório (modal abrindo, toast), nunca como textura permanente.

## 3. Typography

**Display Font:** Syne (com sans-serif fallback)
**Body Font:** DM Sans (com sans-serif fallback)

**Character:** Syne geométrica com peso 700 dá o ar de instrumento — formas que lembram marcações de painel. DM Sans em peso 300 equilibra: leve o suficiente para o body não competir com o número, neutra o suficiente para 70ch de leitura sem fadiga. A combinação comunica "técnica, precisa, estratégica" sem dizer uma palavra.

### Hierarchy
- **Display** (Syne 700, `clamp(2.75rem, 7vw, 5rem)`, line-height 1.05): hero da landing apenas. Uma por página.
- **Headline** (Syne 600, `clamp(1.75rem, 3vw, 2.5rem)`, line-height 1.15): títulos de seção. Demarca capítulos da página.
- **Title** (Syne 600, 1.25rem, line-height 1.3): título de card, painel ou coluna no portal.
- **Body** (DM Sans 300, 1rem, line-height 1.6): prosa, descrição, meta. Máx 65–75ch por coluna.
- **Label** (DM Sans 600, 13px, letter-spacing 0.125em, UPPER): eyebrow de seção, rótulo de campo, texto de botão, tag de indicador. A voz "marcação de instrumento".

### Named Rules
**The 300 Body Rule.** Body é peso 300 por defeito. Peso 400+ aparece só em carga de dados (número, KPI, label de botão) — onde o texto precisa ser lido como dado, não como prosa.
**The One Display Rule.** Display é uma unidade por página. Múltiplos displays destroem o cockpit; vira palavREADo.

## 4. Elevation

Sistema **flat por defeito, tonal layering como profundidade**. A profundidade é descrita em três camadas tonais — abyssal (fundo), navy-mid (base de superfície), navy-light (elevada) — sem sombra. O brilho ciano sobrevive somente como feedback de estado e nunca define elevação.

Em transição: o sistema atual usa `.glass` e `box-shadow: 0 8px 32px rgba(0,0,0,0.3)` com glow ciano. Ambos em retirada conforme a regra Glass Sunset. Novo trabalho segue tonal layering; não introduzir mais `.glass`.

### Shadow Vocabulary (transicional)
- **Glow Hover** (`box-shadow: 0 0 24px -4px rgba(0,212,255,0.2)`): feedback de hover em card/botão. Único shadow ciano legítimo; só em `:hover`, nunca em repouso.
- **None** (default): superfícies em repouso não têm shadow. Profundidade vem do tom.

### Named Rules
**The State-Only Glow Rule.** Glow ciano aparece em `:hover`/`:focus`/`:active` somente. Em repouso, zero shadow — quem define hierarquia é o tom da superfície.
**The Three Layer Rule.** Apenas três tons de superfície: abyssal, mid, light. Quarto tom é proibido; vira ruído no cockpit.

## 5. Components

Táteis e confiantes. Cada componente confirma a ação: peso visual claro nos botões, bordas finas nos inputs, resposta imediata no hover.

### Buttons
- **Shape:** cantos suavemente curvos (10px / `rounded.lg`), não pílula, não retangular.
- **Primary:** gradiente cryo→signal (`linear-gradient(135deg, #00d2ff, #0090ff)`), texto `#fff`, peso 600, padding 14px 32px, font-size 15px. Caixa com glow sutil em repouso (`0 4px 24px rgba(0,210,255,0.25)`) — exceção transitória à State-Only Glow Rule, em retirada para glow só-no-hover.
- **Hover / Focus:** `transform: translateY(-2px)`, glow intensifica, cor desloca para signal-blue. `:focus-visible` outline ciano 2px em `rounded.md`.
- **Outline:** transparente, borda `1px solid rgba(255,255,255,0.25)`, texto branco. Hover: borda fica ciano, bg `rgba(0,212,255,0.08)`.
- **CTA Link:** transparente, texto ciano, label weights — usado em "ver mais", "entrar em contato" terciário.

### Chips (cliente / tag)
- **Style:** fundo `rgba(255,255,255,0.04)`, borda `rgba(255,255,255,0.08)`, texto `rgba(255,255,255,0.6)`, pílula (`rounded.pill`), padding 8px 20px, font-size 14px.
- **State:** cliente inativo/ativo — diferença via opacidade do texto, não via cor de acento.

### Cards / Containers
- **Corner Style:** `rounded.md` (8px), não maior — cantos closedos comunicam precisão técnica.
- **Background:** navy-mid como base tonal. Nada de `.glass` em novo trabalho.
- **Shadow Strategy:** sem shadow em repouso (ver Elevation). Glow ciano only on hover.
- **Border:** default 0; borda `1px solid rgba(0,212,255,0.08)` aparece em hover como sinal.
- **Internal Padding:** 24px (`spacing.lg`).

### Inputs / Fields
- **Style:** fundo `rgba(255,255,255,0.03)`, borda `1px rgba(255,255,255,0.1)`, `rounded.md`, texto branco.
- **Focus:** borda vira ciano, glow fraco `0 0 0 3px rgba(0,212,255,0.15)`.
- **Error:** borda negative; mensagem em negative peso 500.

### Navigation (Sidebar do portal)
- **Style:** navy-mid fixo à esquerda, items text gray-light, ícone 20px ciano quando ativo.
- **Hover / Active:** ativo: bg `rgba(0,212,255,0.08)`, borda esquerda 2px ciano; hover: bg `rgba(255,255,255,0.04)`. Sem glow.

### Canvas Network (signature, em revisão)
A landing hoje tem um canvas de partículas conectadas (`CanvasNetwork`, 60 pontos, linhas dentro de 160px, ciano `rgba(0,210,255,0.15–0.6)`). É a marca registrada atual — definirá o hero. Documentado aqui como **signature em revisão**: está(contra Sheet de acessibilidade `prefers-reduced-motion`, deve pausar/congelar) e contra a doutrina tonal. Próxima iteração deve torná-lo estático ou respeitar reduced-motion säo por defeito.

## 6. Do's and Don'ts

### Do:
- **Do** usar Cryo Cyan (#00d4ff) somente em CTA, link ativo, foco e indicador de estado. Mantenha sob The One Voice Rule (≤10% da tela).
- **Do** construir profundidade com a escala tonal abyssal → mid → light. Três camadas, nada além.
- **Do** usar Syne peso 700 para display (uma vez por página) e DM Sans 300 para body.
- **Do** deixar labels em DM Sans 600, uppercase, letter-spacing 0.125em — a voz "marcação de instrumento".
- **Do** confirmar ações com feedback tátil: `translateY(-2px)` + glow ciano em hover.
- **Do** respeitar `prefers-reduced-motion`: pausar Canvas Network, desativar `translateY`, manter só crossfade.

### Don't:
- **Don't** usar gradiente roxo/rosa SaaS nem glassmorphism decorativo — "SaaS genérico com copy 'boost your productivity'" é anti-referência explícita do PRODUCT.md.
- **Don't** usar `backdrop-filter: blur()` como textura permanente (.glass em retirada pela Glass Sunset Rule).
- **Don't** criar site institucional ultrapassado: tipografia flat sem hierarquia, cores desbotadas, parallax cafona — proibido por nome no PRODUCT.md.
- **Don't** usar dashboard Bootstrap de cards brancos sem identidade, widgets empilhados — proibido por nome.
- **Don't** usar Cryo Cyan em área de fundo larga ou como cor de superfície. É sinal, não pintura.
- **Don't** empilhar mais de três tons de superfície. Quarto tom vira ruído no cockpit.
- **Don't** usar shadow em repouso. Profundidade vem do tom; glow só em estado.
- **Don't** introduzir segundo acento saturado além do ciano (ver The One Voice Rule). Warm amber reservede alerta isolado.