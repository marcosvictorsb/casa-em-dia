import { LancamentoEntity } from '@domains/lancamentos/entity'
import type {
  AtualizarLancamentoInteractorDependencies,
  InputAtualizarLancamento,
} from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import { lancamentoEditavel, NAO_ENCONTRADO } from './lancamento.editavel'
import { prepararDadosDoLancamento } from './preparar.dados.do.lancamento'

/** Substitui o lançamento inteiro. */
export class AtualizarLancamentoInteractor {
  constructor(private params: AtualizarLancamentoInteractorDependencies) {}

  async execute({ usuario, id, corpo }: InputAtualizarLancamento): Promise<HttpResponse> {
    const { lancamentos, presenter } = this.params
    // O endereço é conferido antes do corpo
    const editavel = await lancamentoEditavel(this.params, usuario, id)
    if ('recusa' in editavel) return editavel.recusa
    const preparado = await prepararDadosDoLancamento(
      this.params,
      usuario,
      corpo,
      editavel.mesTravado,
    )
    if ('recusa' in preparado) return preparado.recusa

    if (!(await lancamentos.atualizarDoPagador(usuario, editavel.id, preparado.dados))) {
      return presenter.notFound(NAO_ENCONTRADO)
    }
    const salvo = await lancamentos.buscar(usuario, editavel.id)
    return presenter.ok(LancamentoEntity.paraResposta(salvo, usuario))
  }
}
