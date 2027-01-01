import { beforeEach, describe, expect, it } from 'vitest'
import { CriarReservaInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { ReservaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let reservas: ReservaRepositoryMock
let interactor: CriarReservaInteractor

beforeEach(async () => {
  reservas = new ReservaRepositoryMock()
  interactor = new CriarReservaInteractor({
    reservas,
    presenter: new Presenter(),
  })
})

const dados = { mes: '2026-12', descricao: ' Fictícia ', valorCentavos: 100 }

describe('criar reserva', () => {
  it('cria para quem está logado, ignorando ids enviados', async () => {
    const corpo = { ...dados, id: 99, usuarioId: dono.id }
    expect(await interactor.execute({ usuario: outra, corpo })).toStrictEqual({
      status: 201,
      body: {
        id: 1,
        mes: '2026-12',
        descricao: 'Fictícia',
        valorCentavos: 100,
      },
    })
    expect(await reservas.doMes(dono, '2026-12')).toEqual([])
  })

  it('recusa dados inválidos', async () => {
    const corpo = { ...dados, valorCentavos: 0 }
    expect(await interactor.execute({ usuario: dono, corpo })).toStrictEqual({
      status: 400,
      body: { erro: 'Confira os dados da reserva', campos: ['valorCentavos'] },
    })
    expect(reservas.gravadas).toEqual([])
  })
})
