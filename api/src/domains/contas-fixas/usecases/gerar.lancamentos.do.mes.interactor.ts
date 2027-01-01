import { ContaFixaEntity } from '@domains/contas-fixas/entity'
import type {
  GerarLancamentosDoMesInteractorDependencies,
  InputGerarLancamentosDoMes,
} from '@domains/contas-fixas/interfaces'

/**
 * Cria os lançamentos que faltam das contas ativas da casa, do mês de início até
 * o mês atual. Pode ser chamada quantas vezes for, inclusive ao mesmo tempo: o
 * mês fica registrado junto com o lançamento e não é gerado de novo, mesmo que o
 * lançamento seja excluído. É uso interno, sem endereço próprio.
 */
export class GerarLancamentosDoMesInteractor {
  constructor(private params: GerarLancamentosDoMesInteractorDependencies) {}

  async execute({ casaId, mesAtual, contaId }: InputGerarLancamentosDoMes): Promise<void> {
    const { contas, percentuais, transacao } = this.params
    const casa = { casaId }

    for (const conta of await contas.ativasIniciadas(casa, mesAtual, contaId)) {
      const meses = ContaFixaEntity.mesesPendentes(conta, mesAtual)
      if (meses.length === 0) continue
      // Fora da transação, para contas diferentes não disputarem a mesma linha
      for (const mes of meses) {
        const percentualDono = await percentuais.doMes(casa, mes)
        await percentuais.fixarComRepeticao(casa, mes, percentualDono)
      }

      await transacao.executar(async ({ contas: naTransacao }) => {
        // Relida com a trava: outro pedido pode ter gerado, editado ou desativado
        const atual = await naTransacao.travar(casa, conta.id)
        if (!atual.ativa) return
        const faltam = ContaFixaEntity.mesesPendentes(atual, mesAtual).filter((mes) =>
          meses.includes(mes),
        )
        if (faltam.length === 0) return
        await naTransacao.registrarMeses(casa, conta.id, faltam)
        await naTransacao.criarLancamentos(casa, atual, faltam)
      })
    }
  }
}
