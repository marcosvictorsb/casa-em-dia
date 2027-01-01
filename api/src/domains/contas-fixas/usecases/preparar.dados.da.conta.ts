import type { DadosDaContaFixa } from '@domains/contas-fixas/entity'
import type { IContaFixaRepository } from '@domains/contas-fixas/interfaces'
import { contaFixaSchema } from '@domains/contas-fixas/schemas'
import type { HttpResponse } from '@protocols/http'
import type { IPresenter } from '@protocols/presenter'
import { colunasDoGasto, recusaDoGasto } from '@shared/gasto/colunas'
import type { UsuarioLogado } from '@shared/usuario'
import { camposComErro } from '@shared/validacao'

type Preparado = { dados: DadosDaContaFixa } | { recusa: HttpResponse }

/** Valida o cadastro e devolve as colunas a gravar. Comum a criar e atualizar. */
export async function prepararDadosDaConta(
  { contas, presenter }: { contas: IContaFixaRepository; presenter: IPresenter },
  usuario: UsuarioLogado,
  corpo: unknown,
  percentualDono: number,
): Promise<Preparado> {
  const lido = contaFixaSchema.safeParse(corpo)
  if (!lido.success) {
    return {
      recusa: presenter.badRequest('Confira os dados da conta fixa', camposComErro(lido.error)),
    }
  }
  const recusa = recusaDoGasto(usuario, lido.data, percentualDono)
  if (recusa !== null) return { recusa: presenter.badRequest(recusa, ['divisao']) }

  const pagoPorId = await contas.idDoPagador(usuario, lido.data.pagoPor)
  const { diaVencimento, mesInicio } = lido.data
  return { dados: { ...colunasDoGasto(lido.data, pagoPorId), diaVencimento, mesInicio } }
}
