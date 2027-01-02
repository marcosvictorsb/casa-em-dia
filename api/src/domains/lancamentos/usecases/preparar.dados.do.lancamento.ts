import type { DadosDoLancamento } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import { lancamentoSchema } from '@domains/lancamentos/schemas'
import type { IPercentualRepositoryForaDeTransacao } from '@domains/percentual/interfaces'
import type { HttpResponse } from '@protocols/http'
import type { IPresenter } from '@protocols/presenter'
import { colunasDoGasto, recusaDoGasto } from '@shared/gasto/colunas'
import { mesDeReferencia } from '@shared/mes'
import type { UsuarioLogado } from '@shared/usuario'
import { camposComErro } from '@shared/validacao'

const MES_TRAVADO =
  'Lançamento de conta fixa não muda de mês. Dá para mudar o dia, o valor e o restante.'

type Preparado = { dados: DadosDoLancamento } | { recusa: HttpResponse }

/**
 * Valida o corpo e devolve as colunas a gravar, fixando o percentual do mês.
 * Comum a criar e atualizar.
 */
export async function prepararDadosDoLancamento(
  {
    lancamentos,
    percentuais,
    presenter,
  }: {
    lancamentos: ILancamentoRepository
    percentuais: IPercentualRepositoryForaDeTransacao
    presenter: IPresenter
  },
  usuario: UsuarioLogado,
  corpo: unknown,
  mesTravado: string | null = null,
): Promise<Preparado> {
  const lido = lancamentoSchema.safeParse(corpo)
  if (!lido.success) {
    return {
      recusa: presenter.badRequest('Confira os dados do lançamento', camposComErro(lido.error)),
    }
  }
  const dados = lido.data
  const mes = dados.mes ?? dados.data.slice(0, 7)
  if (!mesDeReferencia.safeParse(mes).success) {
    return { recusa: presenter.badRequest('Confira os dados', ['mes']) }
  }

  if (mesTravado && mes !== mesTravado) {
    return { recusa: presenter.conflict(MES_TRAVADO, ['mes']) }
  }

  const percentualDono = await percentuais.doMes(usuario, mes)
  const recusa = recusaDoGasto(usuario, dados, percentualDono)
  if (recusa !== null) return { recusa: presenter.badRequest(recusa, ['divisao']) }
  const pagoPorId = await lancamentos.idDoPagador(usuario, dados.pagoPor)
  const colunas = colunasDoGasto(dados, pagoPorId)
  // Só depois de tudo validado
  await percentuais.fixarComRepeticao(usuario, mes, percentualDono)
  return { dados: { ...colunas, data: new Date(dados.data), mes } }
}
