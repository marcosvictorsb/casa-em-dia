import { beforeEach, describe, expect, it } from 'vitest'
import { ListarRendasInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { RendaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let rendas: RendaRepositoryMock
let interactor: ListarRendasInteractor

beforeEach(async () => {
  rendas = new RendaRepositoryMock()
  interactor = new ListarRendasInteractor({
    rendas,
    presenter: new Presenter(),
  })
  await rendas.salvar(dono, '2026-12', 111)
  await rendas.salvar(outra, '2026-12', 222)
})

describe('listar rendas', () => {
  it('traz só o que é de quem pediu', async () => {
    expect(await interactor.execute({ usuario: dono, mes: '2026-12' })).toStrictEqual({
      status: 200,
      body: [{ id: 1, mes: '2026-12', valorCentavos: 111 }],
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
