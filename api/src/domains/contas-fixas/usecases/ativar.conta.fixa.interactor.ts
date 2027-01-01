import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type {
  AtivarContaFixaInteractorDependencies,
  InputAtivarContaFixa,
} from '@domains/contas-fixas/interfaces'
import { ativarContaFixaSchema } from '@domains/contas-fixas/schemas'
import type { DaCasa } from '@domains/percentual/interfaces'
import type { HttpResponse } from '@protocols/http'
import { mesEmSaoPaulo, somarMeses } from '@shared/mes'
import { camposComErro } from '@shared/validacao'
import { contaEditavel } from './conta.editavel'

/** Ativa ou desativa. Quem chama é quem paga a conta. */
export class AtivarContaFixaInteractor {
  constructor(private params: AtivarContaFixaInteractorDependencies) {}

  async execute({ usuario, id, corpo }: InputAtivarContaFixa): Promise<HttpResponse> {
    const { contas, percentuais, gerarLancamentos, presenter, agora } = this.params
    const mes = mesEmSaoPaulo(agora())
    const percentualDono = await percentuais.doMes(usuario, mes)

    const editavel = await contaEditavel(this.params, usuario, id, percentualDono)
    if ('recusa' in editavel) return editavel.recusa
    const dados = ativarContaFixaSchema.safeParse(corpo)
    if (!dados.success) {
      return presenter.badRequest('Informe se a conta está ativa', camposComErro(dados.error))
    }

    if (dados.data.ativa) {
      await this.reativar(usuario, editavel.id, mes)
    } else {
      // O que já venceu é gerado antes de parar
      await gerarLancamentos.execute({
        casaId: usuario.casaId,
        mesAtual: mes,
        contaId: editavel.id,
      })
      await contas.desativarDoPagador(usuario, editavel.id)
    }
    const salva = await contas.buscar(usuario, editavel.id)
    return presenter.ok(ContaFixaEntity.paraResposta(salva, usuario, percentualDono))
  }

  /**
   * Volta a gerar a partir do mês atual. Os meses anteriores que ficaram sem
   * lançamento enquanto a conta esteve desativada são marcados como pulados.
   */
  private async reativar(casa: DaCasa, id: number, mesAtual: string) {
    await this.params.transacao.executar(async ({ geracao }) => {
      const conta = await geracao.travar(casa, id)
      if (conta.ativa) return
      const pulados = ContaFixaEntity.mesesPendentes(conta, somarMeses(mesAtual, -1))
      await geracao.registrarMeses(casa, id, pulados)
      await geracao.ativar(casa, id)
    })
  }
}
