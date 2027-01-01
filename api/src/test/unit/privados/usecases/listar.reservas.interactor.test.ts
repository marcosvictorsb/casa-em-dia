import { beforeEach, describe, expect, it } from 'vitest'
import { ListarReservasInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { ReservaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let reservas: ReservaRepositoryMock
let interactor: ListarReservasInteractor

beforeEach(async () => {
  reservas = new ReservaRepositoryMock()
  interactor = new ListarReservasInteractor({
    reservas,
    presenter: new Presenter(),
  })
  await reservas.criar(dono, {
    mes: '2026-12',
    descricao: 'Fictícia',
    valorCentavos: 100,
  })
})

describe('listar reservas', () => {
  it('traz só o que é de quem pediu', async () => {
    expect(await interactor.execute({ usuario: dono, mes: '2026-12' })).toStrictEqual({
      status: 200,
      body: [{ id: 1, mes: '2026-12', descricao: 'Fictícia', valorCentavos: 100 }],
    })
    expect(await interactor.execute({ usuario: outra, mes: '2026-11' })).toStrictEqual({
      status: 200,
      body: [],
    })
  })

  it.each([undefined, '2026-13', ['2026-12']])('recusa o mês %j', async (mes) => {
    expect(await interactor.execute({ usuario: dono, mes })).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
  })
})
