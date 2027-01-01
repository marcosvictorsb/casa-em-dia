import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type {
  CriarContaFixaInteractorDependencies,
  InputCriarContaFixa,
} from '@domains/contas-fixas/interfaces'
import type { HttpResponse } from '@protocols/http'
import { mesEmSaoPaulo } from '@shared/mes'
import { prepararDadosDaConta } from './preparar.dados.da.conta'
import { inicioAntigoDemais } from './recusar.inicio.antigo'

export class CriarContaFixaInteractor {
  constructor(private params: CriarContaFixaInteractorDependencies) {}

  async execute({ usuario, corpo }: InputCriarContaFixa): Promise<HttpResponse> {
    const { contas, percentuais, presenter, agora } = this.params
    // O cadastro vale com o percentual do mês atual, só consultado
    const mes = mesEmSaoPaulo(agora())
    const percentualDono = await percentuais.doMes(usuario, mes)

    const preparado = await prepararDadosDaConta(this.params, usuario, corpo, percentualDono)
    if ('recusa' in preparado) return preparado.recusa
    if (preparado.dados.mesInicio < ContaFixaEntity.inicioMaisAntigo(mes)) {
      return inicioAntigoDemais(presenter)
    }
    const criada = await contas.criar(usuario, preparado.dados)
    return presenter.created(ContaFixaEntity.paraResposta(criada, usuario, percentualDono))
  }
}
