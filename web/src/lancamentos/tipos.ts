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
  /** Gerado por uma conta fixa. */
  contaFixa: boolean
  podeEditar: boolean
}

export interface LancamentosDoMes {
  mes: string
  percentualDono: number
  lancamentos: Lancamento[]
}

export type DadosDoLancamento = Omit<Lancamento, 'id' | 'contaFixa' | 'podeEditar'>

export interface ContaFixa {
  id: number
  descricao: string
  categoria: string
  formaPagamento: FormaPagamento
  valor: number
  pagoPor: Pessoa
  divisao: Divisao
  diaVencimento: number
  mesInicio: string
  ativa: boolean
  podeEditar: boolean
  minhaParte: number
}

export interface ContasFixas {
  mes: string
  percentualDono: number
  totais: { valor: number; minhaParte: number }
  contas: ContaFixa[]
}

export type DadosDaContaFixa = Omit<ContaFixa, 'id' | 'ativa' | 'podeEditar' | 'minhaParte'>
