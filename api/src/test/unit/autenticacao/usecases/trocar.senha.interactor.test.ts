import { beforeEach, describe, expect, it } from 'vitest'
import { TrocarSenhaInteractor } from '@domains/autenticacao/usecases'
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
let interactor: TrocarSenhaInteractor

beforeEach(() => {
  usuarios = new UsuarioRepositoryMock()
  sessoes = new SessaoRepositoryMock()
  interactor = new TrocarSenhaInteractor({
    usuarios,
    sessoes,
    transacao: { executar: (bloco) => bloco({ usuarios, sessoes }) },
    senhas: new SenhaServiceMock(),
    tokens: tokensMock,
    presenter: new Presenter(),
  })
})

const trocar = (senhaAtual: string, tentativasRestantes = 4) =>
  interactor.execute({
    usuario: dono,
    troca: { senhaAtual, novaSenha: 'senha-ficticia-nova' },
    token: `${dono.id}|do-um`,
    tentativasRestantes,
  })
const incorreta = { status: 400, body: { erro: 'Senha atual incorreta' } }

describe('trocar senha', () => {
  it('troca só a própria e revoga só as próprias sessões', async () => {
    const resposta = await trocar('senha-ficticia-um')
    expect(sessoes.ids()).toHaveLength(2)
    expect(sessoes.ids()).not.toContain('do-um')
    expect(resposta).toStrictEqual({ status: 204, token: `${dono.id}|${sessoes.ids()[1]}` })
    expect(await usuarios.senhaHashDe(dono.id)).toBe('hash:senha-ficticia-nova')
    expect(await usuarios.senhaHashDe(outra.id)).toBe('hash:senha-ficticia-dois')
  })

  it('senha atual errada, com tentativas sobrando', async () => {
    expect(await trocar('senha-ficticia-dois')).toStrictEqual(incorreta)
    expect(sessoes.ids()).toEqual(['do-um', 'do-dois'])
  })

  it('na última tentativa encerra a própria sessão', async () => {
    expect(await trocar('errada', 0)).toStrictEqual({
      status: 401,
      body: { erro: 'Muitas tentativas. Entre novamente.' },
      token: null,
    })
    expect(sessoes.ids()).toEqual(['do-dois'])
  })

  it('senha trocada por outro pedido no meio é tratada como errada', async () => {
    usuarios.trocarSenha = async () => false
    expect(await trocar('senha-ficticia-um')).toStrictEqual(incorreta)
    expect(sessoes.ids()).toEqual(['do-um', 'do-dois'])
  })
})
