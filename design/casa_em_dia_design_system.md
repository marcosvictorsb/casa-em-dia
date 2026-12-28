---
name: "Casa em Dia"
description: "Sistema de design claro, moderno e de leitura rápida para controle financeiro compartilhado entre duas pessoas (Rafa 70% e Alex 30%)."
---

## Overview

**Casa em Dia** é um aplicativo web desktop de controle financeiro doméstico para duas pessoas que dividem as despesas da casa de forma proporcional à renda (Rafa 70% e Alex 30%), preservando a privacidade de salário, sobra e gastos pessoais de cada login.

O estilo visual combina **Minimalismo funcional** e ** Clareza editorial de dados**: fundo claro e arejado, cartões brancos com cantos arredondados generosos, amplo espaço em branco e cor principal verde-petróleo. Cada pessoa possui uma cor fixa em toda a interface (azul-cobalto para Rafa, âmbar-terracota para Alex), sempre acompanhada de rótulo textual ou ícone para nunca depender apenas da cor.

## Colors

A paleta é ancorada no **verde-petróleo** (`primary`) para ações principais, navegação ativa e destaques da casa. **Rafa** é identificado pelo azul-cobalto (`rafa`) e **Alex** pelo âmbar-terracota (`alex`), com contêineres suaves e alto contraste para leitura imediata.

- **Regra de acessibilidade:** Nunca usar apenas cor para diferenciar pessoas, status ou variações. Sempre combinar com texto explícito (ex.: "Rafa · 70%", "Pago", "Pendente") ou ícone.
- **Privacidade:** Valores pessoais (salário, sobra mensal e gastos individuais) pertencem apenas ao usuário logado e exibem indicador discreto de privacidade ("Só você vê").

```yaml
colors:
  light:
    primary: "#005C55"
    on-primary: "#FFFFFF"
    primary-container: "#0F766E"
    on-primary-container: "#A3FAEF"
    primary-tint: "#E6F4F2"
    on-primary-tint: "#003733"
    secondary: "#1D4ED8"
    on-secondary: "#FFFFFF"
    tertiary: "#863B00"
    on-tertiary: "#FFFFFF"
    error: "#BF0715"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000B"
    background: "#F5F7F8"
    on-background: "#0B1C30"
    surface: "#F5F7F8"
    surface-dim: "#E2E8EC"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EFF4F5"
    surface-container: "#E7EFF0"
    surface-container-high: "#DCE6E8"
    surface-container-highest: "#D1DFE2"
    on-surface: "#0B1C30"
    surface-variant: "#D9E5E2"
    on-surface-variant: "#3E4947"
    outline: "#6E7977"
    outline-variant: "#CBD5D3"
    inverse-surface: "#213145"
    inverse-on-surface: "#EAF1FF"
    inverse-primary: "#80D5CB"
    rafa: "#2151DA"
    on-rafa: "#FFFFFF"
    rafa-container: "#DCE1FF"
    on-rafa-container: "#001551"
    alex: "#9B4500"
    on-alex: "#FFFFFF"
    alex-container: "#FFDBCA"
    on-alex-container: "#331200"
    success: "#006D30"
    on-success: "#FFFFFF"
    success-container: "#DCFCE7"
    on-success-container: "#00210A"
    warning: "#9B4500"
    on-warning: "#FFFFFF"
    warning-container: "#FEF3C7"
    on-warning-container: "#331200"
  dark:
    primary: "#80D5CB"
    on-primary: "#003733"
    primary-container: "#0F766E"
    on-primary-container: "#A3FAEF"
    background: "#031427"
    on-background: "#D3E4FE"
    surface: "#031427"
    surface-container-lowest: "#000F21"
    surface-container-low: "#0B1C30"
    surface-container: "#102034"
    on-surface: "#D3E4FE"
    on-surface-variant: "#BDC9C6"
    outline: "#889391"
    outline-variant: "#3E4947"
    rafa: "#B7C4FF"
    on-rafa: "#002682"
    rafa-container: "#0039B5"
    on-rafa-container: "#DCE1FF"
    alex: "#FFB68E"
    on-alex: "#532200"
    alex-container: "#763300"
    on-alex-container: "#FFDBCA"
    success: "#79DB8D"
    on-success: "#003916"
    warning: "#FFB68E"
    on-warning: "#532200"
    error: "#FFB4AB"
    on-error: "#690005"
```

## Typography

A tipografia prioriza leitura instantânea de valores monetários e rótulos curtos. **Wix Madefor Display** dá personalidade geométrica limpa aos títulos e grandes totais, enquanto **Instrument Sans** garante legibilidade confortável em tabelas, filtros e textos de interface. **Spline Sans Mono** atende códigos de referência quando necessário.

- Todos os valores em reais (`R$ 1.234,56`), percentuais e datas usam `tabular-nums` para alinhamento vertical perfeito em colunas e cartões.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Layout **desktop-first fluido** com barra lateral fixa de `256px` à esquerda e área principal que aproveita a largura disponível da tela com cartões em colunas (CSS Grid) e listas em formato de tabela. Escala rígida de `4px`/`8px`.

- **Áreas de clique confortáveis:** Botões, itens do menu lateral e linhas clicáveis têm altura mínima de `40px` a `44px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Hierarquia baseada em **camadas tonais** sobre fundo claro (`surface`) com cartões brancos (`surface-container-lowest`) e contornos sutis (`outline-variant`) de `1px`. Sombras são evitadas em repouso para manter a leitura limpa, aparecendo apenas de forma muito difusa em menus suspensos ou foco interativo.

## Shapes

Cantos arredondados suaves e consistentes: cartões principais em `16px` (`lg`), botões e campos de formulário em `12px` (`md`), badges e chips em `9999px` (`full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transições curtas e objetivas em `transform`, `opacity` e cores, sem animações decorativas contínuas.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tom de voz:** Direto, tranquilo e colaborativo, em português do Brasil (ex.: "Acerto do mês", "Rafa paga para Alex", "Só você vê").
- **Capitalização:** Sentence case em títulos, botões e itens de menu ("Resumo do mês", "Novo gasto", "Contas fixas").
- **Formatação:** Moeda sempre em `R$ 1.234,56`, percentuais sem espaço (`70%`, `30%`), datas curtas (`27 dez`, `Out/2026`).
- **Ações:** Verbos claros no botão principal ("Novo gasto", "Registrar acerto").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
