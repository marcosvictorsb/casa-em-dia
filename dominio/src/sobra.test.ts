import { describe, expect, it } from 'vitest'
import { calcularSobra } from './sobra'
import { gastosDoMes, RAFA_70 } from './exemplo.fixture'

const base = {
  pessoa: 'dono' as const,
  salario: 400000,
  gastos: gastosDoMes,
  percentualDono: RAFA_70,
  reservas: [30000],
}

describe('calcularSobra', () => {
  it('no exemplo do planejamento, sobra 1.535,00', () => {
    // 4.000,00 - 1.015,00 (casa) - 800,00 (cartão) - 350,00 (plano) - 300,00
    expect(calcularSobra(base)).toBe(153500)
  })

  it('considera a parte de cada gasto, não quem pagou', () => {
    // 435 (casa) + 200 (cartão) + 150 (plano, pago pela própria pessoa)
    expect(calcularSobra({ ...base, pessoa: 'outra', salario: 200000, reservas: [] })).toBe(121500)
  })

  it('soma várias reservas e pode ficar negativa', () => {
    const sobra = calcularSobra({ ...base, salario: 0, gastos: [], reservas: [100, 200] })
    expect(sobra).toBe(-300)
  })

  it('estorno aumenta a sobra', () => {
    const sobra = calcularSobra({
      ...base,
      gastos: [{ valor: -500, pagoPor: 'dono', divisao: { tipo: 'soDono' } }],
      reservas: [],
    })
    expect(sobra).toBe(400500)
  })

  it('recusa valores inválidos', () => {
    expect(() => calcularSobra({ ...base, salario: -1 })).toThrow()
    expect(() => calcularSobra({ ...base, salario: 10.5 })).toThrow()
    expect(() => calcularSobra({ ...base, reservas: [-1] })).toThrow()
    expect(() => calcularSobra({ ...base, reservas: [0.5] })).toThrow()
    expect(() => calcularSobra({ ...base, gastos: [], percentualDono: 10001 })).toThrow()
  })
})
