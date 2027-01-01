import { beforeEach, describe, expect, it } from 'vitest'
import { BuscarPercentualInteractor } from '@domains/percentual/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../mocks/percentual.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let percentuais: PercentualRepositoryMock
let interactor: BuscarPercentualInteractor

beforeEach(() => {
  percentuais = new PercentualRepositoryMock()
  interactor = new BuscarPercentualInteractor({ percentuais, presenter: new Presenter() })
})

describe('buscar percentual', () => {
  it('devolve o mesmo percentual para os dois, e só o dono pode editar', async () => {
    await percentuais.definir(dono, '2026-10', 6000)
    for (const [usuario, podeEditar] of [
      [dono, true],
      [outra, false],
    ] as const) {
      expect(await interactor.execute({ usuario, mes: '2026-12' })).toEqual({
        status: 200,
        body: { mes: '2026-12', percentualDono: 6000, podeEditar },
      })
    }
  })

  it('usa o inicial quando nada foi gravado, sem gravar o mês consultado', async () => {
    const resposta = await interactor.execute({ usuario: dono, mes: '2026-12' })
    expect(resposta.body).toMatchObject({ percentualDono: 7000 })
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })

  it('não lê o percentual de outra casa', async () => {
    await percentuais.definir({ casaId: 99 }, '2026-10', 1000)
    const resposta = await interactor.execute({ usuario: dono, mes: '2026-12' })
    expect(resposta.body).toMatchObject({ percentualDono: 7000 })
  })

  it.each([undefined, '2026-13', ['2026-12']])('recusa o mês %s', async (mes) => {
    expect(await interactor.execute({ usuario: dono, mes })).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
  })
})
