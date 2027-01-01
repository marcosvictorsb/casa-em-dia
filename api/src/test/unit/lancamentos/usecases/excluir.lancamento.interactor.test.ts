import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ExcluirLancamentoInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { LancamentoRepositoryMock } from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
})

const excluir = (id: unknown, usuario = dono) =>
  new ExcluirLancamentoInteractor({ lancamentos, presenter: new Presenter() }).execute({
    usuario,
    id,
  })

describe('excluir lançamento', () => {
  it('só o pagador exclui', async () => {
    lancamentos.guardar()
    lancamentos.guardar({ divisao: 'SO_DONO' })
    expect(await excluir('1', outra)).toMatchObject({ status: 403 })
    expect(await excluir('2', outra)).toMatchObject({ status: 404 })
    expect(await excluir('1')).toEqual({ status: 204 })
    expect(await excluir('1')).toMatchObject({ status: 404 })
  })

  it('404 se o pagador mudar no meio do pedido', async () => {
    lancamentos.guardar()
    vi.spyOn(lancamentos, 'excluirDoPagador').mockResolvedValueOnce(false)
    expect(await excluir('1')).toMatchObject({ status: 404 })
  })
})
