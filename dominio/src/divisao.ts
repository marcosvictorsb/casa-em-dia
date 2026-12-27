import {
  arredondarFracao,
  CEM_POR_CENTO,
  exigirCentavos,
  exigirPercentual,
  somar,
} from './valores'

/** `dono` é o dono da casa. `outra` é a pessoa que divide com ele. */
export type Pessoa = 'dono' | 'outra'

export interface Partes {
  dono: number
  outra: number
}

export type Divisao =
  | { tipo: 'proporcional' }
  | { tipo: 'meio' }
  | { tipo: 'soDono' }
  | { tipo: 'soOutra' }
  | { tipo: 'personalizado'; parteDono: number; parteOutra: number }

/**
 * Separa um valor em centavos entre as duas pessoas.
 * `percentualDono` é o percentual do mês, em pontos base.
 */
export function dividir(valor: number, divisao: Divisao, percentualDono: number): Partes {
  exigirCentavos(valor)
  exigirPercentual(percentualDono)

  if (divisao.tipo === 'personalizado') {
    const { parteDono, parteOutra } = divisao
    exigirCentavos(parteDono)
    exigirCentavos(parteOutra)
    if (somar([parteDono, parteOutra]) !== valor) {
      throw new Error('As partes personalizadas devem somar o total')
    }
    // Cada parte é zero ou tem o mesmo sinal do total (estorno é negativo)
    const sinal = Math.sign(valor)
    if ([parteDono, parteOutra].some((parte) => parte !== 0 && Math.sign(parte) !== sinal)) {
      throw new Error('As partes personalizadas devem ter o mesmo sinal do total')
    }
    return { dono: parteDono + 0, outra: parteOutra + 0 }
  }

  const percentualOutra = {
    proporcional: CEM_POR_CENTO - percentualDono,
    meio: CEM_POR_CENTO / 2,
    soDono: 0,
    soOutra: CEM_POR_CENTO,
  }[divisao.tipo]

  const outra = arredondarFracao(valor, percentualOutra, CEM_POR_CENTO)
  // Somar 0 transforma -0 em 0
  return { dono: valor - outra + 0, outra }
}
