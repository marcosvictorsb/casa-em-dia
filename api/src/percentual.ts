import type { Banco } from './banco'
import { repetirEmDeadlock } from './deadlock'

const PERCENTUAL_INICIAL = 7000

/**
 * Percentual do dono no mês, em pontos base. Mês ainda sem percentual usa o do
 * anterior mais recente. Só consulta: olhar um mês não o fixa.
 * `casaId` vem sempre do usuário do token.
 */
export async function percentualDoMes(banco: Banco, casaId: number, mes: string): Promise<number> {
  const gravado = await banco.percentual.findFirst({
    where: { casaId, mes: { lte: mes } },
    orderBy: { mes: 'desc' },
  })
  return gravado?.percentualDono ?? PERCENTUAL_INICIAL
}

/**
 * Grava o percentual do mês quando um lançamento é salvo nele, para que mudanças
 * em meses anteriores não o alterem mais. Não muda um valor já gravado.
 */
export async function fixarPercentual(
  banco: Banco,
  casaId: number,
  mes: string,
  percentualDono: number,
) {
  // Pedidos ao mesmo tempo: o primeiro grava e os outros não mudam nada
  const data = { casaId, mes, percentualDono }
  await repetirEmDeadlock(() => banco.percentual.createMany({ data: [data], skipDuplicates: true }))
}
