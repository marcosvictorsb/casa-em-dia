import type {
  BuscarResumoInteractorDependencies,
  InputBuscarResumo,
} from '@domains/resumo/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia, mesEmSaoPaulo } from '@shared/mes'
import { calcularAcertoDoMes } from './calcular.acerto.do.mes'
import { calcularDadosDaPessoa } from './calcular.dados.da.pessoa'

export class BuscarResumoInteractor {
  constructor(private params: BuscarResumoInteractorDependencies) {}

  async execute({ usuario, mes }: InputBuscarResumo): Promise<HttpResponse> {
    const { rendas, reservas, gerarLancamentos, presenter, agora } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)
    const escolhido = lido.data

    const mesAtual = mesEmSaoPaulo(agora())
    // Consultar um mês futuro não grava nada
    if (escolhido <= mesAtual) {
      await gerarLancamentos.execute({ casaId: usuario.casaId, mesAtual })
    }

    const { gastos, percentualDono, ...doAcerto } = await calcularAcertoDoMes(
      this.params,
      usuario,
      escolhido,
      mesAtual,
    )
    const daPessoa = await calcularDadosDaPessoa(
      { rendas, reservas },
      usuario,
      { mes: escolhido, mesAtual, gastos, percentualDono },
    )
    const { pessoa, renda } = daPessoa

    return presenter.ok({
      mes: escolhido,
      eu: pessoa,
      percentualDono,
      minhaParte: daPessoa.minhaParte,
      salario: daPessoa.salario,
      /** Mês do salário usado, quando não é o do próprio resumo. */
      salarioDeMes: renda && renda.mes !== escolhido ? renda.mes : null,
      reservas: daPessoa.reservas,
      totalReservas: daPessoa.totalReservas,
      sobra: daPessoa.sobra,
      ...doAcerto,
    })
  }
}
