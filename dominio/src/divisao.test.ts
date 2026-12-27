import { describe, expect, it } from 'vitest'
import { dividir, type Divisao } from './divisao'

const proporcional: Divisao = { tipo: 'proporcional' }

describe('dividir', () => {
  it('divide proporcionalmente ao percentual do dono', () => {
    expect(dividir(145000, proporcional, 7000)).toEqual({ dono: 101500, outra: 43500 })
  })

  it('divide 50/50, só do dono e só da outra pessoa', () => {
    expect(dividir(20000, { tipo: 'meio' }, 7000)).toEqual({ dono: 10000, outra: 10000 })
    expect(dividir(70000, { tipo: 'soDono' }, 7000)).toEqual({ dono: 70000, outra: 0 })
    expect(dividir(10000, { tipo: 'soOutra' }, 7000)).toEqual({ dono: 0, outra: 10000 })
  })

  it('usa as partes personalizadas', () => {
    const divisao: Divisao = { tipo: 'personalizado', parteDono: 700, parteOutra: 300 }
    expect(dividir(1000, divisao, 7000)).toEqual({ dono: 700, outra: 300 })
  })

  it('recusa partes personalizadas que não somam o total', () => {
    const divisao: Divisao = { tipo: 'personalizado', parteDono: 700, parteOutra: 299 }
    expect(() => dividir(1000, divisao, 7000)).toThrow()
  })

  it('arredonda a parte da outra pessoa e deixa o restante com o dono', () => {
    // 30% de 1001 = 300,3; 30% de 1002 = 300,6; 30% de 5 = 1,5
    expect(dividir(1001, proporcional, 7000)).toEqual({ dono: 701, outra: 300 })
    expect(dividir(1002, proporcional, 7000)).toEqual({ dono: 701, outra: 301 })
    expect(dividir(5, proporcional, 7000)).toEqual({ dono: 3, outra: 2 })
    expect(dividir(101, { tipo: 'meio' }, 7000)).toEqual({ dono: 50, outra: 51 })
    expect(dividir(1, { tipo: 'meio' }, 7000)).toEqual({ dono: 0, outra: 1 })
  })

  it('trata estorno como o valor positivo com sinal invertido', () => {
    expect(dividir(-101, { tipo: 'meio' }, 7000)).toEqual({ dono: -50, outra: -51 })
    expect(dividir(-5, proporcional, 7000)).toEqual({ dono: -3, outra: -2 })
  })

  it('nunca devolve zero negativo', () => {
    // toEqual distingue 0 de -0
    expect(dividir(-1, proporcional, 7000)).toEqual({ dono: -1, outra: 0 })
    expect(dividir(-100, { tipo: 'soDono' }, 7000)).toEqual({ dono: -100, outra: 0 })
    expect(dividir(-0, proporcional, 7000)).toEqual({ dono: 0, outra: 0 })
  })

  it('não perde precisão em valores muito grandes', () => {
    const partes = dividir(Number.MAX_SAFE_INTEGER, { tipo: 'meio' }, 7000)
    expect(partes).toEqual({ dono: 4503599627370495, outra: 4503599627370496 })
  })

  it.each([10.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('recusa o valor %s', (valor) => {
    expect(() => dividir(valor, proporcional, 7000)).toThrow()
  })

  it.each([-1, 10001, 70.5, NaN])('recusa o percentual %s', (percentual) => {
    expect(() => dividir(1000, proporcional, percentual)).toThrow()
  })

  it('recusa partes personalizadas fracionadas', () => {
    const divisao: Divisao = { tipo: 'personalizado', parteDono: 0.5, parteOutra: 0.5 }
    expect(() => dividir(1, divisao, 7000)).toThrow()
  })
})
