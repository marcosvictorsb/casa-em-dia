import { describe, expect, it } from 'vitest'
import { formatarCentavos } from './dinheiro'

describe('formatarCentavos', () => {
  it('formata em reais', () => {
    // O Intl usa espaço não separável depois de "R$"
    expect(formatarCentavos(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56')
  })

  it('não mostra zero negativo', () => {
    expect(formatarCentavos(-0).replace(/\s/g, ' ')).toBe('R$ 0,00')
  })

  it('recusa valor fracionado', () => {
    expect(() => formatarCentavos(10.5)).toThrow()
  })
})
