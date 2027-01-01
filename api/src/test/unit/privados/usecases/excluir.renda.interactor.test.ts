import { beforeEach, describe, expect, it } from 'vitest'
import { ExcluirRendaInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { RendaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let rendas: RendaRepositoryMock
let interactor: ExcluirRendaInteractor

beforeEach(async () => {
  rendas = new RendaRepositoryMock()
  interactor = new ExcluirRendaInteractor({
    rendas,
    presenter: new Presenter(),
  })
  await rendas.salvar(dono, '2026-12', 111)
  await rendas.salvar(outra, '2026-12', 222)
})

const excluir = (mes: unknown) => interactor.execute({ usuario: dono, mes })

describe('excluir renda', () => {
  it('apaga só a própria', async () => {
    expect(await excluir('2026-12')).toStrictEqual({ status: 204 })
    expect(await rendas.doMes(outra, '2026-12')).toHaveLength(1)
  })

  it('responde 404 quando a pessoa não tem salário no mês', async () => {
    expect(await excluir('2026-11')).toStrictEqual({
      status: 404,
      body: { erro: 'Salário não encontrado' },
    })
  })

  it('recusa um mês inválido', async () => {
    expect(await excluir('2026-13')).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
    expect(rendas.gravadas).toHaveLength(2)
  })
})
