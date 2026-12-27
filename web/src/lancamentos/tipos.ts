import type { Divisao, Pessoa } from '@financeiro/dominio'

export type FormaPagamento = 'cartao' | 'pix' | 'debito' | 'dinheiro' | 'descontoEmFolha'

export interface Membro {
  nome: string
  pessoa: Pessoa
}

export interface Opcoes {
  categorias: string[]
  formasPagamento: FormaPagamento[]
}

export interface Lancamento {
  id: number
  data: string
  mes: string
  descricao: string
  categoria: string
  formaPagamento: FormaPagamento
  valor: number
  pagoPor: Pessoa
  divisao: Divisao
  podeEditar: boolean
}

export interface LancamentosDoMes {
  mes: string
  percentualDono: number
  lancamentos: Lancamento[]
}

export type DadosDoLancamento = Omit<Lancamento, 'id' | 'podeEditar'>
