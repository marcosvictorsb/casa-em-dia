# App de controle financeiro a dois

## 1. Objetivo

Substituir a planilha. Cada gasto é lançado uma única vez e o app calcula a divisão, o acerto do mês, a sobra e as parcelas futuras.

Usuários: Rafa e Alex, cada um com seu login.

## 2. Regras

### Divisão
- Padrão proporcional à renda (hoje 70% Rafa, 30% Alex).
- O percentual é configurável pelo dono da casa, digitado direto. Não há cálculo pelos salários no app, porque permitiria descobrir o salário da outra pessoa.
- Cada mês guarda o seu percentual. Mudar o atual não altera meses anteriores.
- Cada gasto pode ser: **proporcional**, **50/50**, **só meu**, **só da outra pessoa** ou **valor personalizado**.
- Arredondamento: a parte de Alex é arredondada ao centavo e Rafa fica com o restante.

### Acerto do mês
`Alex deve = parte de Alex no que Rafa pagou − parte de Rafa no que Alex pagou`

Exemplo com valores fictícios:

| Item | Valor |
|---|---|
| Parte de Alex nas contas da casa | R$ 435,00 |
| Parte de Alex no cartão | R$ 200,00 |
| Parte de Rafa no plano (pago por Alex) | − R$ 350,00 |
| **Alex passa para Rafa** | **R$ 285,00** |

O acerto pode ser marcado como pago, no todo ou em parte.

### Sobra
`sobra = salário − minha parte dos gastos − reservas e gastos pessoais`

Exemplo: 4.000,00 − 1.015,00 − 800,00 − 350,00 − 300,00 = **R$ 1.535,00**.

### Sem contagem dobrada
Uma conta fixa paga no cartão (ex.: YouTube Premium) é **vinculada** ao item importado da fatura, e não somada de novo.

## 3. Visibilidade

| Informação | Rafa | Alex |
|---|---|---|
| Gastos divididos, plano e acerto | vê | vê |
| Gastos de Alex no cartão de Rafa | vê | vê |
| Salário, sobra e gastos pessoais | só os seus | só os seus |

- Todo item importado da fatura começa como **só meu**, portanto privado, até ser marcado como dividido.
- Alex pode lançar gastos.
- Com o percentual visível, dá para estimar a renda da outra pessoa a partir da própria.

## 4. Telas

1. **Resumo do mês:** acerto, minha parte, sobra e navegação entre meses.
2. **Lançamentos:** lista, filtros, novo gasto e edição da divisão.
3. **Contas fixas:** aluguel, internet, luz, condomínio, van, farmácia, IPTU, plano. Repetem todo mês e o valor pode ser ajustado (ex.: luz).
4. **Cartão:** fatura do mês, total de cada pessoa e parcelas futuras.
5. **Importar fatura:** envio do CSV, revisão e confirmação.
6. **Acerto:** detalhamento item a item e botão "marcar como pago".
7. **Configurações:** percentual, salário e categorias.

O app é web e responsivo: funciona no telefone e no computador.

## 5. Importação do CSV do Inter

Colunas esperadas, iguais às da planilha: Data, Lançamento, Categoria, Tipo, Valor. **Confirmar com um arquivo real antes de programar.**

1. Escolher o mês da fatura e enviar o arquivo.
2. O app lê os itens e reconhece parcelas pelo campo Tipo ("Parcela 4/10").
3. Sugere a divisão com base em como o mesmo estabelecimento foi marcado antes.
4. Na revisão, marcar os itens de Alex ou 50/50.
5. Ao confirmar, as parcelas restantes são projetadas nos próximos meses.

Cuidados: importar o mesmo arquivo duas vezes não duplica itens, e uma parcela já projetada é confirmada pela fatura seguinte em vez de criada de novo.

## 6. Tecnologia (JavaScript / TypeScript)

| Parte | Escolha |
|---|---|
| Linguagem | TypeScript |
| Telas | Vue 3 com Vite, aplicação web |
| API | Express, em camadas (ver `ESTRUTURA.md`) |
| Interface | Tailwind CSS |
| Banco | MySQL 8, com Prisma |
| Login | JWT em cookie `httpOnly`, senhas com Argon2 |
| Privacidade | garantida pela API, com testes usando os dois usuários |
| Validação | Zod |
| Leitura do CSV | Papa Parse |
| Testes | Vitest |
| Hospedagem | a definir |

Valores em dinheiro são guardados em **centavos (inteiros)**, para evitar erro de arredondamento.

## 7. Dados principais

| Tabela | Guarda |
|---|---|
| `usuarios` | nome e login |
| `casas` e `membros` | quem divide com quem |
| `percentuais` | divisão de cada mês |
| `rendas` | salário de cada pessoa por mês (privado) |
| `contas_fixas` | modelo das contas que se repetem |
| `lancamentos` | data, mês de referência, descrição, categoria, valor, quem pagou, forma de pagamento, divisão |
| `parcelamentos` | total de parcelas e parcela atual |
| `importacoes` | arquivos de fatura enviados |
| `acertos` | valor, status e data do pagamento |

## 8. Fases

| Fase | Entrega | Pronta quando |
|---|---|---|
| 1. Base | login dos dois, lançamentos, divisão, contas fixas, acerto e sobra | o exemplo, lançado no app, dá acerto de R$ 285,00 |
| 2. Cartão | importação do CSV, parcelas e vínculo com contas fixas | a fatura de exemplo soma R$ 1.000,00, com R$ 200,00 de Alex |
| 3. Acompanhamento | gráficos, limite por categoria, avisos de vencimento | a definir |

## 9. Em aberto

- Falta um CSV real do Inter para validar as colunas.
