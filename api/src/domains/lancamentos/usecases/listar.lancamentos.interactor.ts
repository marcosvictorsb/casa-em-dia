import { LancamentoEntity } from '@domains/lancamentos/entity'
import type {
  InputListarLancamentos,
  ListarLancamentosInteractorDependencies,
} from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia, mesEmSaoPaulo } from '@shared/mes'
import { lancamentosDoMes } from './lancamentos.do.mes'

export class ListarLancamentosInteractor {
  constructor(private params: ListarLancamentosInteractorDependencies) {}

  async execute({ usuario, mes }: InputListarLancamentos): Promise<HttpResponse> {
    const { lancamentos, percentuais, gerarLancamentos, presenter, agora } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)
    const escolhido = lido.data

    const mesAtual = mesEmSaoPaulo(agora())
    // Consultar um mês futuro não grava nada
    if (escolhido <= mesAtual) {
      await gerarLancamentos.execute({ casaId: usuario.casaId, mesAtual })
    }
    const percentualDono = await percentuais.doMes(usuario, escolhido)
    const doMes = await lancamentosDoMes(
      lancamentos,
      usuario,
      escolhido,
      percentualDono,
      mesAtual,
    )
    return presenter.ok({
      mes: escolhido,
      percentualDono,
      previsao: escolhido > mesAtual,
      lancamentos: doMes.map((lancamento) => ({
        ...LancamentoEntity.paraResposta(lancamento, usuario),
        parcela: LancamentoEntity.parcela(lancamento),
        podeVirarContaFixa: LancamentoEntity.podeVirarContaFixa(lancamento, usuario, mesAtual),
      })),
    })
  }
}
