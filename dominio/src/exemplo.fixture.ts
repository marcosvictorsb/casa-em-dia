import type { Gasto } from './acerto'

// Dados fictícios do exemplo do docs/PLANEJAMENTO.md. Rafa é o dono da casa e Alex a outra pessoa.
export const RAFA_70 = 7000

export const contasDaCasa: Gasto[] = [
  { descricao: 'Aluguel', valor: 100000, pagoPor: 'dono', divisao: { tipo: 'proporcional' } },
  { descricao: 'Internet', valor: 10000, pagoPor: 'dono', divisao: { tipo: 'proporcional' } },
  { descricao: 'Luz', valor: 20000, pagoPor: 'dono', divisao: { tipo: 'proporcional' } },
  { descricao: 'Condomínio', valor: 15000, pagoPor: 'dono', divisao: { tipo: 'proporcional' } },
]

export const cartao: Gasto[] = [
  { descricao: 'Cartão, só Rafa', valor: 70000, pagoPor: 'dono', divisao: { tipo: 'soDono' } },
  { descricao: 'Cartão, metade', valor: 20000, pagoPor: 'dono', divisao: { tipo: 'meio' } },
  { descricao: 'Cartão, só Alex', valor: 10000, pagoPor: 'dono', divisao: { tipo: 'soOutra' } },
]

export const plano: Gasto = {
  descricao: 'Plano',
  valor: 50000,
  pagoPor: 'outra',
  divisao: { tipo: 'proporcional' },
}

export const gastosDoMes: Gasto[] = [...contasDaCasa, ...cartao, plano]
