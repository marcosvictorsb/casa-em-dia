import { describe, expect, it } from 'vitest'
import { sugerirContasFixas, type ContaVinculavel } from './vinculo'

const item = (descricao: string, valor = 1000) => ({ descricao, valor, parcela: null })
const conta = (id: number, descricao: string, dados: Partial<ContaVinculavel> = {}) => ({
  id,
  descricao,
  descricaoNaFatura: null,
  valor: 5590,
  ...dados,
})

describe('sugerir a conta fixa de um item da fatura', () => {
  it('pelo nome que veio da última vez, mesmo com outro valor e outra descrição', () => {
    const contas = [conta(1, 'Filmes', { descricaoNaFatura: 'NETFLIX  COM' })]
    expect(sugerirContasFixas([item('Netflix Com', 5990)], contas)).toEqual([1])
  })

  it('por nome parecido, em palavras inteiras', () => {
    const contas = [conta(1, 'Netflix'), conta(2, 'Luz')]
    expect(sugerirContasFixas([item('NETFLIX.COM'), item('LUZIA MODAS')], contas)).toEqual([1, null])
  })

  it('por valor igual', () => {
    expect(sugerirContasFixas([item('ABC', 5590)], [conta(1, 'Academia')])).toEqual([1])
  })

  it('o nome vale mais que o valor', () => {
    const contas = [conta(1, 'Academia'), conta(2, 'Spotify', { valor: 2000 })]
    expect(sugerirContasFixas([item('SPOTIFY', 5590)], contas)).toEqual([2])
  })

  it('na dúvida não sugere', () => {
    expect(sugerirContasFixas([item('A', 5590), item('B', 5590)], [conta(1, 'Gás')])).toEqual([
      null,
      null,
    ])
    expect(
      sugerirContasFixas([item('A', 5590)], [conta(1, 'Gás'), conta(2, 'Água')]),
    ).toEqual([null])
  })

  it('não sugere para parcela nem estorno', () => {
    const contas = [conta(1, 'Netflix')]
    const parcelado = { ...item('NETFLIX'), parcela: { numero: 1, total: 2 } }
    expect(sugerirContasFixas([parcelado, item('NETFLIX', -5590)], contas)).toEqual([null, null])
  })
})
