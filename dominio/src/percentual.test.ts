import { describe, expect, it } from 'vitest'
import { percentualPorRenda } from './percentual'

describe('percentualPorRenda', () => {
  it('calcula o percentual do dono em pontos base', () => {
    expect(percentualPorRenda(700000, 300000)).toBe(7000)
  })

  it('arredonda a parte da outra pessoa e deixa o restante com o dono', () => {
    expect(percentualPorRenda(200000, 100000)).toBe(6667) // outra: 3333,33
    expect(percentualPorRenda(100000, 200000)).toBe(3333) // outra: 6666,67
    expect(percentualPorRenda(19999, 1)).toBe(9999) // outra: 0,5 sobe para 1
  })

  it('aceita uma das rendas zerada', () => {
    expect(percentualPorRenda(400000, 0)).toBe(10000)
    expect(percentualPorRenda(0, 400000)).toBe(0)
  })

  it('não perde precisão em rendas muito grandes', () => {
    expect(percentualPorRenda(7e14, 3e14)).toBe(7000)
  })

  it.each([
    [0, 0],
    [-1, 100],
    [100, -1],
    [10.5, 100],
    [100, NaN],
  ])('recusa as rendas %s e %s', (dono, outra) => {
    expect(() => percentualPorRenda(dono, outra)).toThrow()
  })
})
