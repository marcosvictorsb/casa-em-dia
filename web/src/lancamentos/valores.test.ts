import { describe, expect, it } from 'vitest'
import { lerReais, paraCampo } from './valores'

describe('lerReais', () => {
  it.each([
    ['10', 1000],
    ['10,5', 1050],
    ['0,29', 29],
    ['1,15', 115],
    ['1234,56', 123456],
    ['1.234,56', 123456],
    ['1.234', 123400],
    [' R$ 1.000.000,00 ', 100000000],
    ['-50,00', -5000],
    ['0', 0],
  ])('%s vira %i centavos', (texto, centavos) => {
    expect(lerReais(texto)).toBe(centavos)
  })

  it.each(['', 'abc', '12.50', '1,234.56', '1,234', '10,', ',5', '1..000', '0.500', '0.001', '99999999,00'])(
    'recusa "%s"',
    (texto) => expect(lerReais(texto)).toBeNull(),
  )

  it('volta ao mesmo valor depois de preencher o campo', () => {
    for (const valor of [1, 29, 123456, -5000]) expect(lerReais(paraCampo(valor))).toBe(valor)
  })
})
