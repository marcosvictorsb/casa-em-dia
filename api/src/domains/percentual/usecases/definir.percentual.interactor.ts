import { PercentualEntity } from '@domains/percentual/entity'
import type {
  DefinirPercentualInteractorDependencies,
  InputDefinirPercentual,
} from '@domains/percentual/interfaces'
import { definirPercentualSchema } from '@domains/percentual/schemas'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia, mesEmSaoPaulo, somarMeses } from '@shared/mes'
import { camposComErro } from '@shared/validacao'

/**
 * Muda o percentual de um mês sem mudar os outros. Mês sem percentual herda o
 * anterior: ao mudar um mês passado, o seguinte é fixado com o valor que já
 * tinha, e todos depois dele continuam iguais. Do mês atual em diante, os meses
 * ainda sem percentual acompanham o novo valor.
 */
export class DefinirPercentualInteractor {
  constructor(private params: DefinirPercentualInteractorDependencies) {}

  async execute({ usuario, mes, corpo }: InputDefinirPercentual): Promise<HttpResponse> {
    const { transacao, gerarLancamentos, presenter, agora } = this.params

    // A permissão vem antes: quem não pode mudar não recebe os erros dos dados
    if (!PercentualEntity.podeSerMudadoPor(usuario)) {
      return presenter.forbidden('Somente o dono da casa pode mudar o percentual')
    }
    const mesLido = mesDeReferencia.safeParse(mes)
    if (!mesLido.success) {
      return presenter.badRequest(MENSAGEM_DO_MES, ['mes'])
    }
    const dados = definirPercentualSchema.safeParse(corpo)
    if (!dados.success) {
      return presenter.badRequest('Confira o percentual', camposComErro(dados.error))
    }
    const escolhido = mesLido.data
    const { percentualDono } = dados.data

    const mesAtual = mesEmSaoPaulo(agora())
    // As contas fixas já vencidas entram antes, e os meses delas ficam fixados
    await gerarLancamentos(usuario.casaId, mesAtual)

    await transacao.executar(usuario.casaId, async ({ percentuais }) => {
      if (escolhido < mesAtual) {
        const seguinte = somarMeses(escolhido, 1)
        const anterior = await percentuais.doMes(usuario, seguinte)
        await percentuais.fixar(usuario, seguinte, anterior)
      }
      await percentuais.definir(usuario, escolhido, percentualDono)
    })
    return presenter.ok({ mes: escolhido, percentualDono, podeEditar: true })
  }
}
