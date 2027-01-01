import { describe, expect, it } from 'vitest'
import { ListarOpcoesInteractor } from '@domains/leitura/usecases'
import { Presenter } from '@protocols/presenter'
import { CATEGORIAS } from '@shared/opcoes'

describe('listar opções', () => {
  it('devolve as categorias e as formas de pagamento', async () => {
    const interactor = new ListarOpcoesInteractor({ presenter: new Presenter() })

    expect(await interactor.execute()).toStrictEqual({
      status: 200,
      body: {
        categorias: CATEGORIAS,
        formasPagamento: ['cartao', 'pix', 'debito', 'dinheiro', 'descontoEmFolha'],
      },
    })
  })
})
