import { describe, expect, it } from 'vitest'
import { SairInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'
import { SessaoRepositoryMock, tokensMock } from '../mocks/autenticacao.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

const sair = async (token: unknown) => {
  const sessoes = new SessaoRepositoryMock()
  const interactor = new SairInteractor({ sessoes, tokens: tokensMock, presenter: new Presenter() })
  return { resposta: await interactor.execute({ token }), sessoes: sessoes.ids() }
}

describe('sair', () => {
  it.each([
    [`${dono.id}|do-um`, ['do-dois']],
    [`${outra.id}|do-dois`, ['do-um']],
    [`${outra.id}|do-um`, ['do-um', 'do-dois']],
    [undefined, ['do-um', 'do-dois']],
  ])('encerra só a própria sessão e apaga o cookie: %s', async (token, restam) => {
    expect(await sair(token)).toStrictEqual({
      resposta: { status: 204, token: null },
      sessoes: restam,
    })
  })
})
