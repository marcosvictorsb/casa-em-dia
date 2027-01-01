import { beforeEach, describe, expect, it } from 'vitest'
import { CriarLancamentoInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import {
  corpo,
  LancamentoRepositoryMock,
  PercentualForaDeTransacaoMock,
} from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock
let percentuais: PercentualForaDeTransacaoMock

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
  percentuais = new PercentualForaDeTransacaoMock()
})

const criar = (mudancas?: object, usuario = dono) =>
  new CriarLancamentoInteractor({ lancamentos, percentuais, presenter: new Presenter() }).execute({
    usuario,
    corpo: corpo(mudancas),
  })

describe('criar lançamento', () => {
  it('cria e fixa o percentual do mês do lançamento', async () => {
    expect(await criar({ mes: '2027-01' })).toMatchObject({
      status: 201,
      body: { id: 1, mes: '2027-01', podeEditar: true },
    })
    expect(percentuais.meses(dono.casaId)).toEqual({ '2027-01': 7000 })
  })

  it('quem não pagou não pode editar o que lançou', async () => {
    expect(await criar({}, outra)).toMatchObject({ status: 201, body: { podeEditar: false } })
  })

  it.each([
    [{ valor: 0 }, 'valor'],
    [{ mes: '2026-13' }, 'mes'],
    [{ divisao: { tipo: 'soOutra' }, pagoPor: 'outra' }, 'divisao'],
  ])('recusa %j sem gravar nem fixar', async (mudancas, campo) => {
    expect(await criar(mudancas)).toMatchObject({ status: 400, body: { campos: [campo] } })
    expect(lancamentos.lancamentos).toEqual([])
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })
})
