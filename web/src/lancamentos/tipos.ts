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

export interface ItemDoAcerto {
  id: number
  data: string
  descricao: string
  categoria: string
  contaFixa: boolean
  valor: number
  pagoPor: Pessoa
  divisao: Divisao
  parteDono: number
  parteOutra: number
}

export interface Transferencia {
  de: Pessoa | null
  para: Pessoa | null
}

export interface PagamentoDoAcerto {
  id: number
  de: Pessoa
  valor: number
  data: string
  podeDesfazer: boolean
}

export interface Reserva {
  id: number
  mes: string
  descricao: string
  valorCentavos: number
}

export interface Renda {
  id: number
  mes: string
  valorCentavos: number
}

export interface Percentual {
  mes: string
  percentualDono: number
  podeEditar: boolean
}

export interface ResumoDoMes {
  mes: string
  eu: Pessoa
  percentualDono: number
  minhaParte: number
  /** Salário, reservas e sobra são só de quem está logado. */
  salario: number | null
  reservas: Reserva[]
  totalReservas: number
  sobra: number | null
  acerto: Transferencia & {
    valor: number
    parteOutraNoQueDonoPagou: number
    parteDonoNoQueOutraPagou: number
    itens: ItemDoAcerto[]
  }
  pagamentos: PagamentoDoAcerto[]
  saldo: Transferencia & { falta: number; quitado: boolean }
  podeMarcarComoPago: boolean
}
