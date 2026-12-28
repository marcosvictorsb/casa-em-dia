import { dividir, type Divisao, type Pessoa } from './divisao'
import {
  exigirCentavos,
  exigirNaoNegativo,
  exigirPercentual,
  exigirPessoa,
  somar,
} from './valores'

export interface Gasto {
  descricao?: string
  valor: number
  pagoPor: Pessoa
  divisao: Divisao
}

/** Quem passa quanto para quem. `de` e `para` são nulos quando não há nada a passar. */
export interface Transferencia {
  de: Pessoa | null
  para: Pessoa | null
  valor: number
}

export type ItemDoAcerto<G extends Gasto = Gasto> = G & { parteDono: number; parteOutra: number }

export interface Acerto<G extends Gasto = Gasto> extends Transferencia {
  parteOutraNoQueDonoPagou: number
  parteDonoNoQueOutraPagou: number
  itens: ItemDoAcerto<G>[]
}

export interface Pagamento {
  /** Quem passou o dinheiro. */
  de: Pessoa
  valor: number
}

export interface SaldoDoAcerto {
  de: Pessoa | null
  para: Pessoa | null
  falta: number
  quitado: boolean
}

/** `saldo` positivo: a outra pessoa deve ao dono. Negativo: o dono deve a ela. */
function transferencia(saldo: number): Transferencia {
  if (saldo === 0) return { de: null, para: null, valor: 0 }
  return saldo > 0
    ? { de: 'outra', para: 'dono', valor: saldo }
    : { de: 'dono', para: 'outra', valor: -saldo }
}

/** Acerto dos gastos de um mês, com o percentual guardado para esse mês. */
export function calcularAcerto<G extends Gasto>(gastos: G[], percentualDono: number): Acerto<G> {
  exigirPercentual(percentualDono)

  const itens = gastos.map((gasto): ItemDoAcerto<G> => {
    exigirPessoa(gasto.pagoPor)
    const partes = dividir(gasto.valor, gasto.divisao, percentualDono)
    return { ...gasto, parteDono: partes.dono, parteOutra: partes.outra }
  })

  const parteOutraNoQueDonoPagou = somar(
    itens.filter((item) => item.pagoPor === 'dono').map((item) => item.parteOutra),
  )
  const parteDonoNoQueOutraPagou = somar(
    itens.filter((item) => item.pagoPor === 'outra').map((item) => item.parteDono),
  )
  const saldo = parteOutraNoQueDonoPagou - parteDonoNoQueOutraPagou
  exigirCentavos(saldo)

  return {
    ...transferencia(saldo),
    parteOutraNoQueDonoPagou,
    parteDonoNoQueOutraPagou,
    itens,
  }
}

/**
 * Desconta os pagamentos já feitos e mostra o que falta.
 * Pagamento a mais inverte quem deve.
 */
export function saldoDoAcerto(acerto: Transferencia, pagamentos: Pagamento[]): SaldoDoAcerto {
  const comSinal = (de: Pessoa | null, valor: number) => (de === 'dono' ? -valor : valor)

  exigirNaoNegativo(acerto.valor)
  if (acerto.valor > 0) exigirPessoa(acerto.de)

  const pagos = pagamentos.map(({ de, valor }) => {
    exigirPessoa(de)
    exigirCentavos(valor)
    if (valor <= 0) throw new Error('O pagamento deve ser maior que zero')
    return comSinal(de, valor)
  })

  const saldo = comSinal(acerto.de, acerto.valor) - somar(pagos)
  exigirCentavos(saldo)

  const { de, para, valor } = transferencia(saldo)
  return { de, para, falta: valor, quitado: valor === 0 }
}

export type TipoDeBloco = 'contasFixas' | 'outrosGastos' | 'abatimento'

export interface BlocoDoAcerto<I> {
  tipo: TipoDeBloco
  total: number
  /** `parte` é o que o item pesa no bloco. */
  itens: (I & { parte: number })[]
}

/**
 * Separa os itens do acerto do ponto de vista de quem passa o dinheiro: as
 * partes dele no que a outra pessoa pagou (contas fixas e outros gastos) e, para
 * abater, as partes dela no que ele pagou. O acerto é a soma dos dois primeiros
 * blocos menos o abatimento.
 */
export function blocosDoAcerto<
  I extends { pagoPor: Pessoa; contaFixa: boolean; parteDono: number; parteOutra: number },
>(itens: I[], quemPassa: Pessoa): BlocoDoAcerto<I>[] {
  exigirPessoa(quemPassa)
  const quemRecebe: Pessoa = quemPassa === 'dono' ? 'outra' : 'dono'
  const parteDe = (item: I, pessoa: Pessoa) =>
    pessoa === 'dono' ? item.parteDono : item.parteOutra

  const bloco = (tipo: TipoDeBloco, pagador: Pessoa, doBloco: I[]): BlocoDoAcerto<I> => {
    const devedor = pagador === quemPassa ? quemRecebe : quemPassa
    const comParte = doBloco
      .filter((item) => item.pagoPor === pagador)
      .map((item) => ({ ...item, parte: parteDe(item, devedor) }))
      .filter((item) => item.parte !== 0)
    return { tipo, total: somar(comParte.map((item) => item.parte)), itens: comParte }
  }

  return [
    bloco('contasFixas', quemRecebe, itens.filter((item) => item.contaFixa)),
    bloco('outrosGastos', quemRecebe, itens.filter((item) => !item.contaFixa)),
    bloco('abatimento', quemPassa, itens),
  ]
}
