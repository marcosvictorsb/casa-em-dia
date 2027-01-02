import type { Divisao, ItemDaFatura, Parcela, Pessoa } from '@financeiro/dominio'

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
  /** Texto ("previsto-<n>") nos previstos, que não existem no banco. */
  id: number | string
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
  /** Conta fixa ou parcela de um mês futuro, ainda não lançada. */
  previsto: boolean
  /** Número da parcela, nas compras parceladas. */
  parcela: Parcela | null
  podeEditar: boolean
  podeVirarContaFixa: boolean
}

export interface LancamentosDoMes {
  mes: string
  percentualDono: number
  /** Mês futuro: os valores podem mudar. */
  previsao: boolean
  lancamentos: Lancamento[]
}

export type DadosDoLancamento = Omit<
  Lancamento,
  'id' | 'contaFixa' | 'previsto' | 'parcela' | 'podeEditar' | 'podeVirarContaFixa'
>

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
  id: number | string
  data: string
  descricao: string
  categoria: string
  contaFixa: boolean
  valor: number
  pagoPor: Pessoa
  divisao: Divisao
  parteDono: number
  parteOutra: number
  previsto: boolean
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
  /** Mês futuro: os valores podem mudar e não há pagamento. */
  previsao: boolean
  eu: Pessoa
  percentualDono: number
  minhaParte: number
  /** Salário, reservas e sobra são só de quem está logado. */
  salario: number | null
  /** Mês do salário usado, quando o do mês consultado não foi informado. */
  salarioDeMes: string | null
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

export interface ItemDaPrevia extends Omit<ItemDaFatura, 'chave'> {
  chave: string
  /** A sugestão, ou a da parcela prevista, que pode ser personalizada. */
  divisao: Divisao
  /**
   * `confirmada`: é uma parcela já prevista, com a categoria e a divisão dela.
   * `emDuvida`: parece com mais de uma compra, e a divisão é a sugestão de sempre.
   */
  parcelaPrevista: 'confirmada' | 'emDuvida' | null
  /** Já veio em uma importação anterior: não entra de novo. */
  jaImportado: boolean
  contaFixaSugerida: number | null
}

/** Conta fixa do mês que um item da fatura pode representar. */
export interface ContaDoMes {
  id: number
  descricao: string
  valor: number
}

export interface PreviaDaFatura {
  mes: string
  percentualDono: number
  /** Itens de valor zero, que ficam de fora. */
  ignorados: number
  contasDoMes: ContaDoMes[]
  itens: ItemDaPrevia[]
}

/** Item na tela de revisão, com o que a pessoa escolheu. */
export interface ItemEmRevisao extends ItemDaPrevia {
  incluir: boolean
  /** Marcado para receber uma ação em massa. */
  selecionado: boolean
  /** Conta fixa escolhida, ou nulo se é um gasto à parte. */
  contaFixaId: number | null
}

export interface ResultadoDaImportacao {
  mes: string
  importados: number
  jaImportados: number
  /** Já contados em `importados`. */
  vinculados: number
}

/** Resposta de GET /api/acompanhamento. Valores em centavos, só de quem entrou. */
export interface Acompanhamento {
  mes: string
  eu: Pessoa
  /** Seis meses, do mais antigo até `mes` */
  meses: {
    mes: string
    previsao: boolean
    vazio: boolean
    minhaParte: number
    sobra: number | null
    /** Mês do salário usado, quando não é o da própria linha. */
    salarioDeMes: string | null
  }[]
  origem: { contasFixas: number; cartao: number; outros: number }
  parcelas: { mes: string; total: number }[]
  categorias: { categoria: string; atual: number; anterior: number }[]
}
