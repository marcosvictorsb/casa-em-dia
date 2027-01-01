import { beforeEach, describe, expect, it } from 'vitest'
import { ExcluirReservaInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { ReservaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let reservas: ReservaRepositoryMock
let interactor: ExcluirReservaInteractor

beforeEach(async () => {
  reservas = new ReservaRepositoryMock()
  interactor = new ExcluirReservaInteractor({
    reservas,
    presenter: new Presenter(),
  })
  await reservas.criar(dono, {
    mes: '2026-12',
    descricao: 'Fictícia',
    valorCentavos: 100,
  })
})

const excluir = (id: unknown, usuario = dono) => interactor.execute({ usuario, id })

describe('excluir reserva', () => {
  it('apaga a própria', async () => {
    expect(await excluir('1')).toStrictEqual({ status: 204 })
    expect(reservas.gravadas).toEqual([])
  })

  it('responde 404 para a reserva de outra pessoa, sem apagar', async () => {
    expect(await excluir('1', outra)).toStrictEqual({
      status: 404,
      body: { erro: 'Reserva não encontrada' },
    })
    expect(reservas.gravadas).toHaveLength(1)
  })

  it.each(['0', 'abc', '-1'])('responde 404 para o id %s', async (id) => {
    expect(await excluir(id)).toStrictEqual({
      status: 404,
      body: { erro: 'Reserva não encontrada' },
    })
  })
})
