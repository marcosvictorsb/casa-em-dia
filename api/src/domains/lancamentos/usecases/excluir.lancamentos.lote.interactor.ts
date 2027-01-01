import type {
  ExcluirLancamentosLoteInteractorDependencies,
  InputExcluirLancamentosLote,
} from '@domains/lancamentos/interfaces'
import { excluirLancamentosLoteSchema } from '@domains/lancamentos/schemas'
import type { HttpResponse } from '@protocols/http'
import { camposComErro } from '@shared/validacao'
import { NAO_ENCONTRADO, SO_QUEM_PAGOU } from './lancamento.editavel'

// Lançados dentro da transação, para desfazer tudo
const NAO_VISIVEL = new Error('Lançamento não visível')
const DE_OUTRA_PESSOA = new Error('Lançamento pago por outra pessoa')

/** Exclui vários de uma vez: ou todos, ou nenhum. */
export class ExcluirLancamentosLoteInteractor {
  constructor(private params: ExcluirLancamentosLoteInteractorDependencies) {}

  async execute({ usuario, corpo }: InputExcluirLancamentosLote): Promise<HttpResponse> {
    const { transacao, presenter } = this.params
    const lido = excluirLancamentosLoteSchema.safeParse(corpo)
    if (!lido.success) {
      return presenter.badRequest('Confira os lançamentos escolhidos', camposComErro(lido.error))
    }
    const { ids } = lido.data

    try {
      const excluidos = await transacao.executar(async ({ lancamentos }) => {
        const visiveis = await lancamentos.visiveisPorIds(usuario, ids)
        if (visiveis.length !== ids.length) throw NAO_VISIVEL
        if (visiveis.some(({ pagoPorId }) => pagoPorId !== usuario.id)) throw DE_OUTRA_PESSOA
        const quantos = await lancamentos.excluirVariosDoPagador(usuario, ids)
        // Outro pedido excluiu ou trocou o pagador depois da conferência
        if (quantos !== ids.length) throw NAO_VISIVEL
        return quantos
      })
      return presenter.ok({ excluidos })
    } catch (erro) {
      if (erro === NAO_VISIVEL) return presenter.notFound(NAO_ENCONTRADO)
      if (erro === DE_OUTRA_PESSOA) return presenter.forbidden(SO_QUEM_PAGOU)
      throw erro
    }
  }
}
