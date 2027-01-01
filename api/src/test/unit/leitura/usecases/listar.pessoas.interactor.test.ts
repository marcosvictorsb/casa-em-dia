import { describe, expect, it } from 'vitest'
import { ListarPessoasInteractor } from '@domains/leitura/usecases'
import { Presenter } from '@protocols/presenter'
import { PessoaRepositoryMock } from '../mocks/pessoa.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

describe('listar pessoas', () => {
  it('devolve só nome e posição das pessoas da casa, igual para os dois', async () => {
    const pessoas = new PessoaRepositoryMock()
    pessoas.cadastrar(dono.casaId, dono, outra)
    pessoas.cadastrar(99, { nome: 'Pessoa Alheia', papel: 'DONO' })
    const interactor = new ListarPessoasInteractor({ pessoas, presenter: new Presenter() })

    for (const usuario of [dono, outra]) {
      expect(await interactor.execute({ usuario })).toStrictEqual({
        status: 200,
        body: [
          { nome: 'Pessoa Um', pessoa: 'dono' },
          { nome: 'Pessoa Dois', pessoa: 'outra' },
        ],
      })
    }
  })
})
