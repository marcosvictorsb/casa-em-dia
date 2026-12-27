import { describe, expect, it } from 'vitest'
import { calcularAcerto, saldoDoAcerto, type Gasto } from './acerto'
import { cartao, contasDaCasa, gastosDoMes, plano, RAFA_70 } from './exemplo.fixture'

const metade = (valor: number, pagoPor: Gasto['pagoPor']): Gasto => ({
  valor,
  pagoPor,
  divisao: { tipo: 'meio' },
})

describe('calcularAcerto', () => {
  it('no exemplo do planejamento, Alex passa 285,00 para Rafa', () => {
    const acerto = calcularAcerto(gastosDoMes, RAFA_70)
    expect(acerto).toMatchObject({ de: 'outra', para: 'dono', valor: 28500 })
    expect(acerto.parteOutraNoQueDonoPagou).toBe(63500)
    expect(acerto.parteDonoNoQueOutraPagou).toBe(35000)
  })

  it('bate com os subtotais do exemplo', () => {
    expect(calcularAcerto(contasDaCasa, RAFA_70).valor).toBe(43500)
    expect(calcularAcerto(cartao, RAFA_70).valor).toBe(20000)
    expect(calcularAcerto([plano], RAFA_70)).toMatchObject({ de: 'dono', valor: 35000 })
  })

  it('detalha cada gasto, preservando os campos de quem chamou', () => {
    const gastos = [{ id: 'a', ...plano }]
    expect(calcularAcerto(gastos, RAFA_70).itens).toEqual([
      { id: 'a', ...plano, parteDono: 35000, parteOutra: 15000 },
    ])
  })

  it('inverte o acerto quando o dono deve', () => {
    const acerto = calcularAcerto([metade(1000, 'outra')], RAFA_70)
    expect(acerto).toMatchObject({ de: 'dono', para: 'outra', valor: 500 })
  })

  it('zera sem devolver zero negativo nem devedor', () => {
    const acerto = calcularAcerto([metade(1000, 'dono'), metade(1000, 'outra')], RAFA_70)
    expect(acerto).toMatchObject({ de: null, para: null })
    expect(acerto.valor).toBe(0)
  })

  it('mês sem gastos fica zerado', () => {
    expect(calcularAcerto([], RAFA_70)).toEqual({
      de: null,
      para: null,
      valor: 0,
      parteOutraNoQueDonoPagou: 0,
      parteDonoNoQueOutraPagou: 0,
      itens: [],
    })
  })

  it('arredonda gasto a gasto', () => {
    // Duas vezes 51, e não a metade de 202
    expect(calcularAcerto([metade(101, 'dono'), metade(101, 'dono')], RAFA_70).valor).toBe(102)
  })

  it('desconta o estorno', () => {
    const acerto = calcularAcerto([metade(1001, 'dono'), metade(-1001, 'dono')], RAFA_70)
    expect(acerto.valor).toBe(0)
    expect(acerto.de).toBeNull()
  })

  it('recusa valor e percentual inválidos, mesmo sem gastos', () => {
    expect(() => calcularAcerto([metade(0.5, 'dono')], RAFA_70)).toThrow()
    expect(() => calcularAcerto([], 70.5)).toThrow()
  })

  it('recusa soma que passa do limite seguro', () => {
    const enorme: Gasto = {
      valor: Number.MAX_SAFE_INTEGER,
      pagoPor: 'dono',
      divisao: { tipo: 'soOutra' },
    }
    expect(() => calcularAcerto([enorme, enorme], RAFA_70)).toThrow()
  })
})

describe('saldoDoAcerto', () => {
  const acerto = calcularAcerto(gastosDoMes, RAFA_70)

  it('sem pagamentos, falta o valor todo', () => {
    expect(saldoDoAcerto(acerto, [])).toEqual({
      de: 'outra',
      para: 'dono',
      falta: 28500,
      quitado: false,
    })
  })

  it('desconta pagamentos parciais', () => {
    const saldo = saldoDoAcerto(acerto, [
      { de: 'outra', valor: 10000 },
      { de: 'outra', valor: 8500 },
    ])
    expect(saldo).toEqual({ de: 'outra', para: 'dono', falta: 10000, quitado: false })
  })

  it('fica quitado quando tudo é pago', () => {
    const saldo = saldoDoAcerto(acerto, [{ de: 'outra', valor: 28500 }])
    expect(saldo).toEqual({ de: null, para: null, falta: 0, quitado: true })
  })

  it('pagamento a mais inverte quem deve', () => {
    const saldo = saldoDoAcerto(acerto, [{ de: 'outra', valor: 30000 }])
    expect(saldo).toEqual({ de: 'dono', para: 'outra', falta: 1500, quitado: false })
  })

  it('pagamento no sentido contrário aumenta a dívida', () => {
    const saldo = saldoDoAcerto(acerto, [{ de: 'dono', valor: 1500 }])
    expect(saldo).toEqual({ de: 'outra', para: 'dono', falta: 30000, quitado: false })
  })

  it('desconta pagamentos de um acerto em que o dono deve', () => {
    const saldo = saldoDoAcerto(calcularAcerto([plano], RAFA_70), [{ de: 'dono', valor: 5000 }])
    expect(saldo).toEqual({ de: 'dono', para: 'outra', falta: 30000, quitado: false })
  })

  it.each([0, -100, 10.5, NaN])('recusa pagamento de %s', (valor) => {
    expect(() => saldoDoAcerto(acerto, [{ de: 'outra', valor }])).toThrow()
  })
})
