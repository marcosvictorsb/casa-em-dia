import { LancamentoEntity } from '@domains/lancamentos/entity'
import type {
  CriarLancamentoInteractorDependencies,
  InputCriarLancamento,
} from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import { prepararDadosDoLancamento } from './preparar.dados.do.lancamento'

export class CriarLancamentoInteractor {
  constructor(private params: CriarLancamentoInteractorDependencies) {}

  async execute({ usuario, corpo }: InputCriarLancamento): Promise<HttpResponse> {
    const { lancamentos, presenter } = this.params
    const preparado = await prepararDadosDoLancamento(this.params, usuario, corpo)
    if ('recusa' in preparado) return preparado.recusa

    const criado = await lancamentos.criar(usuario, preparado.dados)
    return presenter.created(LancamentoEntity.paraResposta(criado, usuario))
  }
}
