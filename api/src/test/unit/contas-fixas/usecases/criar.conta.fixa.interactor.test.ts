import { beforeEach, describe, expect, it } from 'vitest'
import { CriarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { ContaFixaRepositoryMock } from '../mocks/conta.fixa.repository.mock'
import { dono } from '../../../apoio/usuarios.mock'

let contas: ContaFixaRepositoryMock
let percentuais: PercentualRepositoryMock
let interactor: CriarContaFixaInteractor

beforeEach(() => {
  contas = new ContaFixaRepositoryMock()
  percentuais = new PercentualRepositoryMock()
  interactor = new CriarContaFixaInteractor({
    contas,
    percentuais,
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
})

const corpo = (mudancas: object = {}) => ({
  descricao: 'Aluguel',
  categoria: 'Moradia',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  diaVencimento: 10,
  mesInicio: '2026-12',
  ...mudancas,
})

const criar = (mudancas?: object, usuario = dono) =>
  interactor.execute({ usuario, corpo: corpo(mudancas) })

describe('criar conta fixa', () => {
  it('cria sem fixar o percentual do mês', async () => {
    expect(await criar()).toMatchObject({ status: 201, body: { id: 1, minhaParte: 700 } })
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })

  it.each([
    [{ valor: 0 }, 'valor'],
    [{ divisao: { tipo: 'soOutra' }, pagoPor: 'outra' }, 'divisao'],
    [{ mesInicio: '2024-11' }, 'mesInicio'],
  ])('recusa %j', async (mudancas, campo) => {
    expect(await criar(mudancas)).toMatchObject({ status: 400, body: { campos: [campo] } })
    expect(contas.contas).toEqual([])
  })
})
