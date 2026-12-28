import { describe, expect, it } from 'vitest'
import { blocosDoAcerto, calcularAcerto } from './acerto'
import { cartao, contasDaCasa, plano } from './exemplo.fixture'

const gastos = [
  ...contasDaCasa.map((gasto) => ({ ...gasto, contaFixa: true })),
  ...cartao.map((gasto) => ({ ...gasto, contaFixa: false })),
  { ...plano, contaFixa: true },
]
const { itens } = calcularAcerto(gastos, 7000)

describe('blocosDoAcerto', () => {
  it('fecha o exemplo: 435,00 + 200,00 - 350,00', () => {
    expect(blocosDoAcerto(itens, 'outra').map(({ tipo, total }) => [tipo, total])).toEqual([
      ['contasFixas', 43500],
      ['outrosGastos', 20000],
      ['abatimento', 35000],
    ])
  })

  it('quando o dono passa, os lados se invertem', () => {
    expect(blocosDoAcerto(itens, 'dono').map(({ total }) => total)).toEqual([35000, 0, 63500])
  })

  it('recusa pessoa inválida', () => {
    expect(() => blocosDoAcerto(itens, 'x' as never)).toThrow('Pessoa inválida')
  })
})
