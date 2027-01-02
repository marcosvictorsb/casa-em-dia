import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import { inicioAntigoDemais, prepararDadosDaConta } from '@domains/contas-fixas/usecases'
import { LancamentoEntity } from '@domains/lancamentos/entity'
import type {
  InputTornarContaFixa,
  TornarContaFixaInteractorDependencies,
} from '@domains/lancamentos/interfaces'
import type { HttpResponse } from '@protocols/http'
import { mesEmSaoPaulo } from '@shared/mes'
import { pessoaDoPapel } from '@shared/pessoa'
import { NAO_ENCONTRADO } from './lancamento.editavel'

const RECUSAS = {
  jaEContaFixa: 'Este lançamento já é de uma conta fixa',
  importado: 'Item importado da fatura não pode virar conta fixa',
  estorno: 'Estorno não pode virar conta fixa',
}

/**
 * Cria uma conta fixa a partir de um lançamento e liga os dois. O mês do
 * lançamento fica registrado como resolvido, para não ser gerado de novo. Quem
 * paga e o mês de início vêm do lançamento, nunca da tela.
 */
export class TornarContaFixaInteractor {
  constructor(private params: TornarContaFixaInteractorDependencies) {}

  async execute({ usuario, id, corpo }: InputTornarContaFixa): Promise<HttpResponse> {
    const { transacao, presenter, agora } = this.params
    const lancamentoId = LancamentoEntity.idDe(id)
    if (lancamentoId === null) return presenter.notFound(NAO_ENCONTRADO)
    const mesAtual = mesEmSaoPaulo(agora())

    // Com a linha travada, dois pedidos ao mesmo tempo não criam duas contas
    return transacao.executar(async ({ lancamentos, contas, geracao, percentuais }) => {
      const lancamento = await lancamentos.travarVisivel(usuario, lancamentoId)
      if (!lancamento) return presenter.notFound(NAO_ENCONTRADO)
      if (lancamento.pagoPorId !== usuario.id) {
        return presenter.forbidden('Somente quem pagou pode tornar o lançamento uma conta fixa')
      }
      const impedimento = LancamentoEntity.impedimentoParaContaFixa(lancamento, mesAtual)
      // O mês antigo é recusado depois do corpo, como no cadastro de conta fixa
      if (impedimento !== null && impedimento !== 'mesAntigo') {
        return presenter.conflict(RECUSAS[impedimento])
      }

      const percentualDono = await percentuais.doMes(usuario, mesAtual)
      const preparado = await prepararDadosDaConta(
        { contas, presenter },
        usuario,
        // Por cima do que veio no corpo
        { ...(corpo as object), pagoPor: pessoaDoPapel(usuario.papel), mesInicio: lancamento.mes },
        percentualDono,
      )
      if ('recusa' in preparado) return preparado.recusa
      if (impedimento === 'mesAntigo') return inicioAntigoDemais(presenter)

      const criada = await contas.criar(usuario, preparado.dados)
      await geracao.registrarMeses(usuario, criada.id, [lancamento.mes])
      await lancamentos.vincularContaFixa(usuario, lancamentoId, criada.id)
      return presenter.created(ContaFixaEntity.paraResposta(criada, usuario, percentualDono))
    })
  }
}
