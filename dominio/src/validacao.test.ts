import { describe, expect, it } from 'vitest'
import { calcularAcerto, saldoDoAcerto, type Transferencia } from './acerto'
import { formatarCentavos } from './dinheiro'
import { dividir, type Pessoa } from './divisao'
import { calcularSobra } from './sobra'

const invalida = 'Dono' as Pessoa
const devePagar: Transferencia = { de: 'outra', para: 'dono', valor: 500 }

describe('validação de entradas', () => {
  it('recusa parte personalizada com sinal oposto ao total', () => {
    const divisao = { tipo: 'personalizado', parteDono: 1500, parteOutra: -500 } as const
    expect(() => dividir(1000, divisao, 7000)).toThrow('mesmo sinal')
  })

  it('aceita estorno personalizado', () => {
    const divisao = { tipo: 'personalizado', parteDono: -700, parteOutra: -300 } as const
    expect(dividir(-1000, divisao, 7000)).toEqual({ dono: -700, outra: -300 })
  })

  it('recusa pessoa inválida no gasto, no pagamento e na sobra', () => {
    const gasto = { valor: 1000, pagoPor: invalida, divisao: { tipo: 'meio' } } as const
    expect(() => calcularAcerto([gasto], 7000)).toThrow('Pessoa inválida')
    expect(() => saldoDoAcerto(devePagar, [{ de: invalida, valor: 100 }])).toThrow('Pessoa inválida')
    const sobra = { pessoa: invalida, salario: 1000, gastos: [], percentualDono: 7000, reservas: [] }
    expect(() => calcularSobra(sobra)).toThrow('Pessoa inválida')
  })

  it('recusa acerto com valor negativo', () => {
    expect(() => saldoDoAcerto({ ...devePagar, valor: -100 }, [])).toThrow()
  })

  it('recusa formatar valor fora do intervalo seguro', () => {
    expect(() => formatarCentavos(1e21)).toThrow()
  })
})
