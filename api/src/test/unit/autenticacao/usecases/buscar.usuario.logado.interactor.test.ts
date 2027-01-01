import { describe, expect, it } from 'vitest'
import { BuscarUsuarioLogadoInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'

describe('buscar usuário logado', () => {
  it.each([
    [dono, 'dono'],
    [outra, 'outra'],
  ])('devolve só os dados públicos de quem está logado: %#', async (usuario, pessoa) => {
    const interactor = new BuscarUsuarioLogadoInteractor({ presenter: new Presenter() })
    expect(await interactor.execute({ usuario })).toStrictEqual({
      status: 200,
      body: { nome: usuario.nome, email: usuario.email, pessoa },
    })
  })
})
