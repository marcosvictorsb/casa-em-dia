import { calcularSobra, dividir } from '@financeiro/dominio'
import type {
  BuscarResumoInteractorDependencies,
  InputBuscarResumo,
} from '@domains/resumo/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia, mesEmSaoPaulo } from '@shared/mes'
import { pessoaDoPapel } from '@shared/pessoa'
import { calcularAcertoDoMes } from './calcular.acerto.do.mes'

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
    const pessoa = pessoaDoPapel(usuario.papel)
    // Daqui para baixo, só dados do próprio usuário
    // Do mês atual em diante, sem salário no mês vale o último informado
    const renda =
      escolhido < mesAtual
        ? (await rendas.doMes(usuario, escolhido))[0]
        : await rendas.ultimaAte(usuario, escolhido)
    const minhasReservas = await reservas.doMes(usuario, escolhido)
    const salario = renda?.valorCentavos ?? null
    const valoresReservados = minhasReservas.map((reserva) => reserva.valorCentavos)

    return presenter.ok({
      mes: escolhido,
      eu: pessoa,
      percentualDono,
      minhaParte: gastos.reduce(
        (soma, gasto) => soma + dividir(gasto.valor, gasto.divisao, percentualDono)[pessoa],
        0,
      ),
      salario,
      /** Mês do salário usado, quando não é o do próprio resumo. */
      salarioDeMes: renda && renda.mes !== escolhido ? renda.mes : null,
      reservas: minhasReservas,
      totalReservas: valoresReservados.reduce((soma, valor) => soma + valor, 0),
      sobra:
        salario === null
          ? null
          : calcularSobra({
              pessoa,
              salario,
              gastos,
              percentualDono,
              reservas: valoresReservados,
            }),
      ...doAcerto,
    })
  }
}
