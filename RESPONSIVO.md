# Layout responsivo (tarefa 13)

O app passa a ser usado bastante no telefone. O computador continua funcionando
como hoje.

## Situação atual

As telas não têm nenhuma adaptação por largura (nenhuma classe `sm:`, `md:`,
`lg:` ou `xl:` em páginas e componentes). No telefone:

- o menu lateral, fixo em 256 px, toma a maior parte da tela;
- grades de 2, 3 e 4 colunas ficam espremidas (Resumo, Contas fixas,
  Configurações, janelas de cadastro, troca de senha);
- as tabelas (lançamentos, contas fixas, importação, acerto, resumo) só cabem
  rolando para o lado ou quebrando o texto.

A base ajuda: o `viewport` já está configurado, a API não muda e boa parte dos
botões já tem 44 px de altura.

## Regras do projeto

| Largura | Classe | Layout |
|---|---|---|
| até 767 px (telefone) | sem prefixo | uma coluna, menu embaixo, listas em cartões |
| 768 a 1023 px (tablet) | `md:` | duas colunas onde couber, tabelas |
| 1024 px ou mais | `lg:` | o layout de hoje, com menu lateral |

- Menor largura atendida: **360 px**, sem rolagem lateral da página.
- Área de toque de pelo menos 44 x 44 px.
- Campos com fonte de 16 px no telefone, para o iPhone não dar zoom ao focar.
- Respeitar a área segura do aparelho (barra inferior e entalhe).
- Nada de informação só ao passar o mouse.
- A mesma tela e a mesma lógica: muda só a apresentação. Nenhuma regra de
  cálculo ou de privacidade é alterada.

## Etapas

Cada etapa é testada no telefone antes da próxima.

### 13.1 Estrutura e navegação
- Menu inferior com **Resumo, Lançamentos, Acerto e Mais**. "Mais" abre Contas
  fixas, Importar fatura, Configurações e Sair.
- Menu lateral só a partir de `lg:`.
- Barra superior compacta, com título e seletor de mês sempre à mão.
- Janelas em tela cheia no telefone, com os botões de ação fixos embaixo.
- Tela de entrada conferida.

**Pronto quando:** todas as telas são alcançáveis no telefone e o computador
continua igual.

### 13.2 Lançamentos (uso mais frequente)
- Cada lançamento vira um cartão: descrição e valor em destaque; data, quem
  pagou e divisão embaixo.
- Botão flutuante "Novo gasto".
- Filtros recolhidos atrás de um botão, com a busca visível.
- Janela de gasto em uma coluna, com teclado numérico no valor.
- Exclusão em lote: modo "Selecionar", com a barra de ações acima do menu.

**Pronto quando:** dá para lançar, editar e excluir um gasto com uma mão, sem
rolar para o lado.

### 13.3 Resumo e Acerto
- Blocos empilhados; o valor do acerto aparece primeiro.
- Tabelas do acerto e do resumo viram listas.
- "Marcar como pago" com largura total.

**Pronto quando:** se vê quanto é o acerto sem rolar a tela.

### 13.4 Contas fixas e Configurações
- Contas fixas em cartões, com os totais em uma coluna.
- Janela de conta fixa, percentual, salário, reservas e senha em uma coluna.

**Pronto quando:** todo cadastro pode ser feito pelo telefone.

### 13.5 Importar fatura
- Envio por botão de escolher arquivo (arrastar não existe no telefone).
- Itens em cartões; marcar e mudar a divisão no próprio cartão.
- Totais e "Confirmar" fixos embaixo.

**Pronto quando:** uma fatura com 40 itens pode ser revisada no telefone.

### 13.6 Atalho na tela inicial (opcional)
- Ícone, nome e abertura sem a barra do navegador (manifesto de PWA).
- Sem funcionamento offline: guardar dados no aparelho exigiria cuidar da
  privacidade deles.

## Como verificar

- O script `web/scripts/capturas.mjs` passa a fotografar também em 360 x 800 e
  390 x 844, além de 1280 x 1024, e a falhar se houver rolagem lateral.
- Testes de tela para o menu e para as ações que mudam de lugar.
- Teste real no Android e/ou iPhone de vocês ao fim de cada etapa.

## Execução

- Agente `frontend` em cada etapa e `revisor` depois.
- 13.1 vem primeiro. As demais mexem em telas diferentes e podem seguir em
  paralelo, mas uma por vez facilita o teste.
- Atualizar no `CLAUDE.md` a frase "App web, desenhado para a tela do
  computador" para "App web responsivo: telefone e computador".
- Um push na `main` publica no servidor: cada etapa só sobe depois do teste.

## Decisões em aberto

1. **Menu no telefone:** barra inferior (proposta) ou menu lateral que abre por
   um botão.
2. **Atalho na tela inicial (13.6):** fazer ou não.
3. **Ordem:** este trabalho passa à frente das tarefas 8 a 11, ou entra depois.
