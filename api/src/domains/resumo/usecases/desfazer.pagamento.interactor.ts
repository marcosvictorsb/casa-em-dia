import { PagamentoEntity } from '@domains/resumo/entity'
import type {
  DesfazerPagamentoInteractorDependencies,
  InputDesfazerPagamento,
} from '@domains/resumo/interfaces'
import type { HttpResponse } from '@protocols/http'

const NAO_ENCONTRADO = 'Pagamento não encontrado'

export class DesfazerPagamentoInteractor {
  constructor(private params: DesfazerPagamentoInteractorDependencies) {}

  async execute({ usuario, id }: InputDesfazerPagamento): Promise<HttpResponse> {
    const { pagamentos, presenter } = this.params
    const lido = PagamentoEntity.idDe(id)
    const pagamento = lido === null ? null : await pagamentos.buscarDaCasa(usuario, lido)
    if (lido === null || !pagamento) return presenter.notFound(NAO_ENCONTRADO)
    if (pagamento.deId === usuario.id) {
      return presenter.forbidden('Somente quem registrou pode desfazer o pagamento')
    }
    const excluiu = await pagamentos.excluirRecebido(usuario, lido)
    return excluiu ? presenter.noContent() : presenter.notFound(NAO_ENCONTRADO)
  }
}
