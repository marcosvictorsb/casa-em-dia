import type {
  ExcluirLancamentoInteractorDependencies,
  InputExcluirLancamento,
} from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import { lancamentoEditavel, NAO_ENCONTRADO } from './lancamento.editavel'

export class ExcluirLancamentoInteractor {
  constructor(private params: ExcluirLancamentoInteractorDependencies) {}

  async execute({ usuario, id }: InputExcluirLancamento): Promise<HttpResponse> {
    const { lancamentos, presenter } = this.params
    const editavel = await lancamentoEditavel(this.params, usuario, id)
    if ('recusa' in editavel) return editavel.recusa

    const excluiu = await lancamentos.excluirDoPagador(usuario, editavel.id)
    return excluiu ? presenter.noContent() : presenter.notFound(NAO_ENCONTRADO)
  }
}
