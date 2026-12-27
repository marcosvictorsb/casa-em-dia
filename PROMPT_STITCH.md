# Prompts para o Google Stitch

**Como usar:** crie um projeto no Stitch em modo web, envie o **prompt base** e depois os prompts das telas, **um de cada vez**, no mesmo projeto. Os nomes e valores são fictícios, para não enviar dados reais.

---

## Prompt base

```
Crie o design de um app web, para tela de computador, de controle financeiro para duas pessoas que dividem as contas da casa. Todos os textos em português do Brasil e valores em reais (R$ 1.234,56).

Usuários: Rafa (dono da conta) e Alex (com quem divide). A divisão padrão é proporcional à renda: Rafa 70%, Alex 30%. Cada pessoa tem seu login. Salário, sobra e gastos pessoais são privados.

Estilo: limpo, moderno e de leitura rápida. Fundo claro, cartões com cantos arredondados, bastante espaço, uma cor principal verde-petróleo. Uma cor fixa para identificar Rafa e outra para Alex em todo o app. Valores em destaque, com algarismos alinhados. Nunca depender só de cor: usar também texto ou ícone. Bom contraste e áreas de clique confortáveis. Aproveitar a largura da tela, com cartões em colunas e listas em formato de tabela.

Menu lateral fixo com: Resumo, Lançamentos, Cartão, Contas fixas, Acerto e Configurações. Botão "Novo gasto" em destaque no topo.

Comece pela tela Resumo do mês.
```

## 1. Resumo do mês

```
Tela "Resumo do mês", visão de Rafa.
- Topo: seletor de mês (Dezembro 2026) com setas.
- Cartão principal: "Alex te passa R$ 285,00", status "Pendente" e botão "Ver acerto".
- Cartão "Minha sobra": R$ 1.535,00, marcado como privado com ícone de cadeado. Detalhe: salário R$ 4.000,00, casa R$ 1.015,00, cartão R$ 800,00, plano de saúde R$ 350,00, reservas R$ 300,00.
- Gráfico simples de gastos por categoria.
- Lista curta dos últimos lançamentos.
```

## 2. Lançamentos

```
Tela "Lançamentos" do mês.
- Busca e filtros em chips: Todos, Divididos, Só meus, De Alex, Cartão.
- Tabela com colunas: data, descrição, categoria com ícone, forma de pagamento, valor total e um selo da divisão: "70/30", "50/50", "Só meu" ou "De Alex".
- Itens parcelados mostram "4/10". Itens privados mostram um cadeado.
```

## 3. Novo lançamento

```
Tela "Novo gasto", em formulário rápido, numa janela sobre a tela atual.
- Valor grande no topo.
- Descrição, data e categoria.
- "Quem pagou": Rafa ou Alex.
- "Forma de pagamento": Cartão, Pix, Débito, Dinheiro, Desconto em folha.
- "Como dividir": opções Proporcional (70/30), 50/50, Só meu, Só de Alex, Personalizado.
- Prévia ao vivo: "Rafa R$ 70,00, Alex R$ 30,00".
- Opção "É parcelado" com número de parcelas.
- Botão "Salvar".
```

## 4. Contas fixas

```
Tela "Contas fixas".
- Total mensal no topo, com a parte de cada pessoa.
- Lista: Aluguel R$ 1.000,00, Internet R$ 100,00, Luz R$ 200,00, Condomínio R$ 150,00 e Plano de saúde R$ 500,00 (pago por Alex, descontado em folha).
- Cada item mostra quem paga, a divisão, a parte de cada um e o status do mês (paga ou a pagar).
- Permitir editar o valor só deste mês. Botão "Nova conta fixa".
```

## 5. Cartão

```
Tela "Cartão" (Banco Inter), usando o estilo do app, sem logotipo do banco.
- Fatura de Dezembro: total R$ 1.000,00, sendo Rafa R$ 800,00 e Alex R$ 200,00.
- Botão "Importar fatura (CSV)".
- Seção "Parcelas futuras": gráfico de barras dos próximos 6 meses e lista das compras parceladas com parcela atual, total e valor.
- Lista dos itens da fatura com o selo da divisão.
```

## 6. Importar fatura

```
Fluxo "Importar fatura" em duas telas.
Tela 1: escolher o mês da fatura e enviar um arquivo CSV.
Tela 2: "Revisar itens". Lista com data, lançamento, categoria, parcela e valor. Cada item começa como "Só meu" e pode ser trocado com um clique para "50/50", "De Alex" ou "Proporcional". Permitir selecionar vários itens de uma vez. Destacar item que já existe como conta fixa, com a ação "Vincular". Rodapé fixo com os totais de Rafa e Alex e o bot~ão "Confirmar importação".
```

## 7. Acerto do mês

```
Tela "Acerto do mês".
- Destaque: "Alex te passa R$ 285,00".
- Cálculo em três blocos que podem ser expandidos:
  1) Parte de Alex nas contas da casa: R$ 435,00
  2) Parte de Alex no cartão: R$ 200,00
  3) Sua parte no plano de saúde (pago por Alex): - R$ 350,00
- Botões "Marcar como pago", "Pagamento parcial" e "Compartilhar resumo".
- Histórico dos meses anteriores com status.
```

## 8. Login e configurações

```
Duas telas.
"Entrar": e-mail, senha e botão "Entrar".
"Configurações": percentual de divisão, com opção "Calcular pelos salários" ou "Definir manualmente" e aviso de que meses anteriores não mudam; meu salário (privado, com cadeado); categorias; pessoa com quem divido; sair.
```

## 9. Visão de Alex

```
Crie a tela "Resumo do mês" na visão de Alex, no mesmo estilo. Mostrar "Você passa R$ 285,00 para Rafa", os gastos divididos e os gastos de Alex no cartão. Não mostrar salário, sobra nem gastos pessoais de Rafa.
```
