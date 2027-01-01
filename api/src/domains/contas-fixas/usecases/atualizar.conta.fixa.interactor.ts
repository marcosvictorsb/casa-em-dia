import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type {
  AtualizarContaFixaInteractorDependencies,
  InputAtualizarContaFixa,
} from '@domains/contas-fixas/interfaces'
import type { HttpResponse } from '@protocols/http'
import { mesEmSaoPaulo } from '@shared/mes'
import { contaEditavel } from './conta.editavel'
import { prepararDadosDaConta } from './preparar.dados.da.conta'
import { inicioAntigoDemais } from './recusar.inicio.antigo'

/** Substitui o cadastro inteiro, sem mudar se está ativa. */
export class AtualizarContaFixaInteractor {
  constructor(private params: AtualizarContaFixaInteractorDependencies) {}

  async execute({ usuario, id, corpo }: InputAtualizarContaFixa): Promise<HttpResponse> {
    const { contas, percentuais, gerarLancamentos, presenter, agora } = this.params
    const mes = mesEmSaoPaulo(agora())
    const percentualDono = await percentuais.doMes(usuario, mes)

    const editavel = await contaEditavel(this.params, usuario, id, percentualDono)
    if ('recusa' in editavel) return editavel.recusa
    const preparado = await prepararDadosDaConta(this.params, usuario, corpo, percentualDono)
    if ('recusa' in preparado) return preparado.recusa
    const { dados } = preparado

    // Um cadastro antigo pode manter o início que tem, mas não recuar mais
    const atual = await contas.buscar(usuario, editavel.id)
    if (
      dados.mesInicio < ContaFixaEntity.inicioMaisAntigo(mes) &&
      dados.mesInicio < atual.mesInicio
    ) {
      return inicioAntigoDemais(presenter)
    }
    // O que já venceu é gerado antes, com os valores antigos
    await gerarLancamentos.execute({
      casaId: usuario.casaId,
      mesAtual: mes,
      contaId: editavel.id,
    })
    if (!(await contas.atualizarDoPagador(usuario, editavel.id, dados))) {
      return presenter.notFound('Conta fixa não encontrada')
    }
    const salva = await contas.buscar(usuario, editavel.id)
    return presenter.ok(ContaFixaEntity.paraResposta(salva, usuario, percentualDono))
  }
}
