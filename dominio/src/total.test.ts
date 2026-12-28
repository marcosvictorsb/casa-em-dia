import { describe, expect, it } from 'vitest'
import { partesPorCategoria, totalDasPartes, totalDosValores } from './total'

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

describe('partesPorCategoria', () => {
  const itens = [
    { categoria: 'Moradia', valor: 100000, divisao: { tipo: 'proporcional' as const } },
    { categoria: 'Compras', valor: 101, divisao: { tipo: 'meio' as const } },
    { categoria: 'Compras', valor: 101, divisao: { tipo: 'meio' as const } },
    { categoria: 'Saúde', valor: 5000, divisao: { tipo: 'soDono' as const } },
  ]

  it('soma a parte da pessoa, da maior para a menor', () => {
    expect(partesPorCategoria(itens, 'outra', 7000)).toEqual([
      { categoria: 'Moradia', total: 30000 },
      { categoria: 'Compras', total: 102 },
    ])
    expect(partesPorCategoria(itens, 'dono', 7000)).toEqual([
      { categoria: 'Moradia', total: 70000 },
      { categoria: 'Saúde', total: 5000 },
      { categoria: 'Compras', total: 100 },
    ])
  })

  it('lista vazia', () => {
    expect(partesPorCategoria([], 'dono', 7000)).toEqual([])
  })
})
