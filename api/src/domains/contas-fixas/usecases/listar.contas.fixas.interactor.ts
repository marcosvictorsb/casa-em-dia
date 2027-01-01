import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type {
  InputListarContasFixas,
  ListarContasFixasInteractorDependencies,
} from '@domains/contas-fixas/interfaces'
import type { HttpResponse } from '@protocols/http'
import { mesEmSaoPaulo } from '@shared/mes'

export class ListarContasFixasInteractor {
  constructor(private params: ListarContasFixasInteractorDependencies) {}

  async execute({ usuario }: InputListarContasFixas): Promise<HttpResponse> {
    const { contas, percentuais, gerarLancamentos, presenter, agora } = this.params
    await gerarLancamentos.execute({ casaId: usuario.casaId, mesAtual: mesEmSaoPaulo(agora()) })

    const mes = mesEmSaoPaulo(agora())
    const percentualDono = await percentuais.doMes(usuario, mes)
    const respostas = (await contas.visiveis(usuario, percentualDono)).map((conta) =>
      ContaFixaEntity.paraResposta(conta, usuario, percentualDono),
    )
    // Só as que entram neste mês: ativas e já iniciadas
    const doMes = respostas.filter((conta) => conta.ativa && conta.mesInicio <= mes)
    return presenter.ok({
      mes,
      percentualDono,
      totais: {
        valor: doMes.reduce((soma, conta) => soma + conta.valor, 0),
        minhaParte: doMes.reduce((soma, conta) => soma + conta.minhaParte, 0),
      },
      contas: respostas,
    })
  }
}
