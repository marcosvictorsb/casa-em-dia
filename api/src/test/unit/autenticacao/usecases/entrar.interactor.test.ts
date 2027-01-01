import { beforeEach, describe, expect, it } from 'vitest'
import { EntrarInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'
import {
  SenhaServiceMock,
  SessaoRepositoryMock,
  tokensMock,
  UsuarioRepositoryMock,
} from '../mocks/autenticacao.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let usuarios: UsuarioRepositoryMock
let sessoes: SessaoRepositoryMock
let senhas: SenhaServiceMock
let interactor: EntrarInteractor

beforeEach(() => {
  usuarios = new UsuarioRepositoryMock()
  sessoes = new SessaoRepositoryMock()
  senhas = new SenhaServiceMock()
  interactor = new EntrarInteractor({
    usuarios,
    sessoes,
    senhas,
    tokens: tokensMock,
    hashFalso: Promise.resolve('hash-falso'),
    presenter: new Presenter(),
  })
})

const entrar = (email: string, senha: string, tokenAnterior?: string) =>
  interactor.execute({ corpo: { email, senha }, tokenAnterior })
const recusado = { status: 401, body: { erro: 'E-mail ou senha incorretos' } }

describe('entrar', () => {
  it.each([
    [dono, 'senha-ficticia-um', 'dono'],
    [outra, 'senha-ficticia-dois', 'outra'],
  ])('abre a sessão de quem entrou: %#', async (usuario, senha, pessoa) => {
    const resposta = await entrar(usuario.email, senha)
    expect(resposta).toStrictEqual({
      status: 200,
      body: { nome: usuario.nome, email: usuario.email, pessoa },
      token: `${usuario.id}|${sessoes.ids()[2]}`,
    })
  })

  it('recusa a senha da outra pessoa', async () => {
    expect(await entrar(dono.email, 'senha-ficticia-dois')).toStrictEqual(recusado)
    expect(sessoes.ids()).toEqual(['do-um', 'do-dois'])
  })

  it('e-mail inexistente confere o hash falso', async () => {
    expect(await entrar('ninguem@exemplo.com', 'x')).toStrictEqual(recusado)
    expect(senhas.conferidos).toEqual(['hash-falso'])
  })

  it('recusa dados inválidos', async () => {
    expect(await entrar('um', 'x')).toStrictEqual({
      status: 400,
      body: { erro: 'Informe e-mail e senha' },
    })
    expect(senhas.conferidos).toEqual([])
  })

  it('encerra a sessão do cookie anterior', async () => {
    await entrar(outra.email, 'senha-ficticia-dois', `${dono.id}|do-um`)
    expect(sessoes.ids()).not.toContain('do-um')
    expect(sessoes.ids()).toContain('do-dois')
  })

  it('senha trocada durante a conferência: não deixa sessão', async () => {
    usuarios.porId = async () => ({ ...dono, senhaHash: 'trocada' })
    const resposta = await entrar(dono.email, 'senha-ficticia-um', `${dono.id}|do-um`)
    expect(resposta).toStrictEqual(recusado)
    expect(sessoes.ids()).toEqual(['do-um', 'do-dois'])
  })
})
