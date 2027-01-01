# Tarefa 10: gráficos, limites e avisos

## 10.1 Avisos de vencimento

**Onde aparecem:** um quadro no topo do Resumo e um contador no menu.

| Situação | Quando avisa |
|---|---|
| A vencer | a partir de 3 dias antes |
| Vence hoje | no dia |
| Atrasada | depois do vencimento, até ser marcada como paga |

- Precisa de um botão **"Marcar como paga"** em cada conta fixa do mês. Sem isso, o app não sabe o que já foi pago.
- Só quem paga a conta recebe o aviso.
- Não avisa conta descontada em folha nem conta paga no cartão.
- A **fatura do cartão** tem um aviso próprio, com o dia de vencimento informado em Configurações.
- "Paga a conta" é diferente de "acerto pago", que continua como está.

## 10.2 Limite por categoria

- Cada pessoa define os **seus** limites, e só ela os vê.
- O limite é mensal, sobre a **minha parte** dos gastos da categoria.
- Vale para os meses seguintes até ser alterado. Mudar não altera meses passados.
- Barra por categoria: normal até 80%, **atenção** de 80% a 100%, **estourado** acima de 100%. Sempre com texto, não só cor.
- Ao lançar um gasto que passe do limite, o app avisa, mas não impede.

## 10.3 Gráficos

| Gráfico | Mostra |
|---|---|
| Por categoria (já existe no Resumo) | minha parte no mês, agora com a marca do limite |
| Últimos 6 meses | minha parte e minha sobra, mês a mês |
| Origem dos gastos | contas fixas, cartão e outros |
| Parcelas futuras | quanto já está comprometido (depende da tarefa 8) |

- Ficam em uma tela nova, **Acompanhamento**.
- Meses sem salário informado não mostram a sobra.
- Meses anteriores ao uso do app aparecem vazios, sem inventar valores.

## Ordem e critério de "pronto"

| Etapa | Pronta quando |
|---|---|
| 10.1 Avisos | uma conta vencida aparece para quem paga e some ao ser marcada como paga |
| 10.2 Limites | a categoria muda de estado em 80% e 100%, e o outro usuário não vê o limite |
| 10.3 Gráficos | os valores batem com o Resumo de cada mês |

## Fica de fora por enquanto
Aviso por e-mail ou notificação no celular. Depende do app publicado e de um serviço de envio.

## Decidido
1. Avisos somente dentro do app.
2. O limite é sobre a minha parte, não sobre o total da casa.
3. O aviso começa 3 dias antes do vencimento.
