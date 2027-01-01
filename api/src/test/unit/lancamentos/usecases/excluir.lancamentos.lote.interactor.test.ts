import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ExcluirLancamentosLoteInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { LancamentoRepositoryMock } from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
  lancamentos.guardar()
  lancamentos.guardar({ pagoPorId: outra.id })
  lancamentos.guardar({ pagoPorId: outra.id, divisao: 'SO_OUTRA' })
  lancamentos.guardar()
})

/** Como a transação de verdade: o erro lançado no bloco desfaz o que foi feito. */
const excluir = (ids: unknown) =>
  new ExcluirLancamentosLoteInteractor({
    transacao: {
      async executar(bloco) {
        const antes = lancamentos.lancamentos
        try {
          return await bloco({ lancamentos })
        } catch (erro) {
          lancamentos.lancamentos = antes
          throw erro
        }
      },
    },
    presenter: new Presenter(),
  }).execute({ usuario: dono, corpo: { ids } })

describe('excluir lançamentos em lote', () => {
  it('exclui todos, sem contar os repetidos', async () => {
    expect(await excluir([1, 4, 1])).toEqual({ status: 200, body: { excluidos: 2 } })
    expect(lancamentos.lancamentos).toHaveLength(2)
  })

  it.each([
    [[1, 2], 403],
    [[1, 3], 404],
    [[1, 2, 3], 404],
    [[1, 99], 404],
    [[], 400],
  ])('%j responde %i e não exclui nada', async (ids, status) => {
    expect(await excluir(ids)).toMatchObject({ status })
    expect(lancamentos.lancamentos).toHaveLength(4)
  })

  it('desfaz se excluir menos do que conferiu', async () => {
    const original = lancamentos.excluirVariosDoPagador.bind(lancamentos)
    vi.spyOn(lancamentos, 'excluirVariosDoPagador').mockImplementationOnce(async (usuario) =>
      original(usuario, [1]),
    )
    expect(await excluir([1, 4])).toMatchObject({ status: 404 })
    expect(lancamentos.lancamentos).toHaveLength(4)
  })

  it('outros erros seguem adiante', async () => {
    vi.spyOn(lancamentos, 'visiveisPorIds').mockRejectedValueOnce(new Error('falha'))
    await expect(excluir([1])).rejects.toThrow('falha')
  })
})
