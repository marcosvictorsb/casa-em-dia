import { AcompanhamentoEntity, type MesDoAcompanhamento } from '@domains/acompanhamento/entity'
import type {
  BuscarAcompanhamentoInteractorDependencies,
  InputBuscarAcompanhamento,
} from '@domains/acompanhamento/interfaces'
import { GastoDoMesEntity } from '@domains/resumo/entity'
import { calcularDadosDaPessoa } from '@domains/resumo/usecases'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia, mesEmSaoPaulo, somarMeses } from '@shared/mes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'

/** Dados dos gráficos. Os valores de cada mês saem do mesmo cálculo do resumo. */
export class BuscarAcompanhamentoInteractor {
  constructor(private params: BuscarAcompanhamentoInteractorDependencies) {}

  async execute({ usuario, mes }: InputBuscarAcompanhamento): Promise<HttpResponse> {
    const { gerarLancamentos, presenter, agora } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)
    const escolhido = lido.data

    const mesAtual = mesEmSaoPaulo(agora())
    const quantos = AcompanhamentoEntity.MESES
    const ultimos = Array.from({ length: quantos }, (_, i) =>
      somarMeses(escolhido, i + 1 - quantos),
    )
    // Consultar só meses futuros não grava nada
    if (ultimos[0]! <= mesAtual) {
      await gerarLancamentos.execute({ casaId: usuario.casaId, mesAtual })
    }

    const pessoa = pessoaDoPapel(usuario.papel)
    const carregar = this.carregador(usuario, mesAtual)

    const meses = []
    for (const doGrafico of ultimos) {
      const { lancamentos, percentualDono } = await carregar(doGrafico)
      const { minhaParte, sobra, renda, reservas } = await calcularDadosDaPessoa(this.params, usuario, {
        mes: doGrafico,
        mesAtual,
        gastos: lancamentos.map((item) => GastoDoMesEntity.doLancamento(item)),
        percentualDono,
      })
      // Vazio é o mês em que nada foi informado, e não só o sem lançamento
      const doProprioMes = renda?.mes === doGrafico
      const vazio = lancamentos.length === 0 && reservas.length === 0 && !doProprioMes
      meses.push({
        mes: doGrafico,
        previsao: doGrafico > mesAtual,
        vazio,
        minhaParte,
        sobra: vazio ? null : sobra,
        /** Mês do salário usado, quando não é o da própria linha. */
        salarioDeMes: !vazio && renda && !doProprioMes ? renda.mes : null,
      })
    }

    // Os meses depois do atual, qualquer que seja o escolhido
    const parcelas = []
    for (let i = 1; i <= quantos; i++) {
      const futuro = somarMeses(mesAtual, i)
      const total = AcompanhamentoEntity.totalDasParcelas(await carregar(futuro), pessoa)
      parcelas.push({ mes: futuro, total })
    }

    const doEscolhido = await carregar(escolhido)
    const doAnterior = await carregar(somarMeses(escolhido, -1))

    return presenter.ok({
      mes: escolhido,
      eu: pessoa,
      meses,
      origem: AcompanhamentoEntity.origem(doEscolhido, pessoa),
      parcelas,
      categorias: AcompanhamentoEntity.categorias(doEscolhido, doAnterior, pessoa),
    })
  }

  /** Um mês entra em mais de um gráfico: consulta cada um uma vez por pedido. */
  private carregador(usuario: UsuarioLogado, mesAtual: string) {
    const { percentuais, lancamentos } = this.params
    const lidos = new Map<string, MesDoAcompanhamento>()
    return async (mes: string) => {
      let doMes = lidos.get(mes)
      if (!doMes) {
        const percentualDono = await percentuais.doMes(usuario, mes)
        doMes = {
          percentualDono,
          lancamentos: await lancamentos.doMes(usuario, mes, percentualDono, mesAtual),
        }
        lidos.set(mes, doMes)
      }
      return doMes
    }
  }
}
