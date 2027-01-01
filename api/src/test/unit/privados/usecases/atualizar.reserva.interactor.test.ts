import { beforeEach, describe, expect, it } from 'vitest'
import { AtualizarReservaInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { ReservaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let reservas: ReservaRepositoryMock
let interactor: AtualizarReservaInteractor

beforeEach(async () => {
  reservas = new ReservaRepositoryMock()
  interactor = new AtualizarReservaInteractor({
    reservas,
    presenter: new Presenter(),
  })
  await reservas.criar(dono, {
    mes: '2026-12',
    descricao: 'Fictícia',
    valorCentavos: 100,
  })
})

const dados = { mes: '2026-12', descricao: 'Nova', valorCentavos: 200 }
const atualizar = (id: unknown, corpo: unknown, usuario = dono) =>
  interactor.execute({ usuario, id, corpo })

describe('atualizar reserva', () => {
  it('atualiza a própria', async () => {
    expect(await atualizar('1', dados)).toStrictEqual({
      status: 200,
      body: { id: 1, ...dados },
    })
  })

  it('responde 404 para a reserva de outra pessoa, sem alterar', async () => {
    expect(await atualizar('1', dados, outra)).toStrictEqual({
      status: 404,
      body: { erro: 'Reserva não encontrada' },
    })
    expect(reservas.gravadas).toMatchObject([{ valorCentavos: 100 }])
  })

  it.each(['0', 'abc', '1.5', '2147483648', '2'])('responde 404 para o id %s', async (id) => {
    expect(await atualizar(id, dados)).toStrictEqual({
      status: 404,
      body: { erro: 'Reserva não encontrada' },
    })
  })

  it('confere os dados antes de procurar a reserva', async () => {
    expect(await atualizar('abc', { ...dados, valorCentavos: 0 })).toStrictEqual({
      status: 400,
      body: { erro: 'Confira os dados da reserva', campos: ['valorCentavos'] },
    })
  })
})
