import { beforeEach, describe, expect, it } from 'vitest'
import { CriarCasaComUsuariosInteractor } from '@domains/autenticacao/usecases'
import { SenhaServiceMock, UsuarioRepositoryMock } from '../mocks/autenticacao.mock'

let usuarios: UsuarioRepositoryMock
let interactor: CriarCasaComUsuariosInteractor

beforeEach(() => {
  usuarios = new UsuarioRepositoryMock()
  usuarios.contas = []
  interactor = new CriarCasaComUsuariosInteractor({ usuarios, senhas: new SenhaServiceMock() })
})

const ambiente = {
  CASA_NOME: ' Casa fictícia ',
  USUARIO_DONO_NOME: 'Pessoa Um',
  USUARIO_DONO_EMAIL: ' UM@exemplo.com ',
  USUARIO_DONO_SENHA: 'senha-ficticia-um',
  USUARIO_OUTRA_NOME: 'Pessoa Dois',
  USUARIO_OUTRA_EMAIL: 'dois@exemplo.com',
  USUARIO_OUTRA_SENHA: 'senha-ficticia-dois',
}

describe('criar casa com usuários', () => {
  it('grava os dois, só com o hash da senha', async () => {
    await interactor.execute(ambiente)
    expect(usuarios.casas).toStrictEqual([
      {
        nome: 'Casa fictícia',
        usuarios: [
          {
            papel: 'DONO',
            nome: 'Pessoa Um',
            email: 'um@exemplo.com',
            senhaHash: 'hash:senha-ficticia-um',
          },
          {
            papel: 'OUTRA',
            nome: 'Pessoa Dois',
            email: 'dois@exemplo.com',
            senhaHash: 'hash:senha-ficticia-dois',
          },
        ],
      },
    ])
  })

  it('recusa dados inválidos citando só os nomes das variáveis', async () => {
    const invalido = { ...ambiente, USUARIO_OUTRA_EMAIL: 'um@exemplo.com' }
    await expect(interactor.execute(invalido)).rejects.toThrow(
      /^Preencha no \.env: USUARIO_OUTRA_EMAIL\. /,
    )
    expect(usuarios.casas).toEqual([])
  })

  it('não mexe em banco que já tem usuários', async () => {
    usuarios = new UsuarioRepositoryMock()
    interactor = new CriarCasaComUsuariosInteractor({ usuarios, senhas: new SenhaServiceMock() })
    await expect(interactor.execute(ambiente)).rejects.toThrow('Já existem usuários neste banco')
    expect(usuarios.casas).toEqual([])
  })
})
