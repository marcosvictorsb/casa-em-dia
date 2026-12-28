import { describe, expect, it } from 'vitest'
import { totalDasPartes, totalDosValores } from './total'

describe('totalDosValores', () => {
  it('soma em centavos, com estorno', () => {
    expect(totalDosValores([{ valor: 10 }, { valor: 20 }, { valor: -5 }])).toBe(25)
  })

  it('lista vazia soma zero', () => {
    expect(totalDosValores([])).toBe(0)
  })

  it('recusa valor que não é inteiro', () => {
    expect(() => totalDosValores([{ valor: 0.1 }])).toThrow('inteiro em centavos')
  })
})

describe('totalDasPartes', () => {
  it('arredonda item a item e fecha com o total', () => {
    const itens = [
      { valor: 101, divisao: { tipo: 'meio' as const } },
      { valor: 101, divisao: { tipo: 'meio' as const } },
      { valor: 1000, divisao: { tipo: 'proporcional' as const } },
      { valor: 500, divisao: { tipo: 'soOutra' as const } },
    ]
    const partes = totalDasPartes(itens, 7000)
    expect(partes).toEqual({ dono: 800, outra: 902 })
    expect(partes.dono + partes.outra).toBe(totalDosValores(itens))
  })

  it('lista vazia', () => {
    expect(totalDasPartes([], 7000)).toEqual({ dono: 0, outra: 0 })
  })
})
