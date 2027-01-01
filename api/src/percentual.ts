import type { Banco } from '@infra/database/banco'
import { naCasaTravada } from '@infra/database/casa-travada'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import type { Prisma } from './gerado/prisma/client'
import { somarMeses } from '@shared/mes'

const PERCENTUAL_INICIAL = 7000

/**
 * Percentual do dono no mês, em pontos base. Mês ainda sem percentual usa o do
 * anterior mais recente. Só consulta: olhar um mês não o fixa.
 * `casaId` vem sempre do usuário do token.
 */
export async function percentualDoMes(
  banco: Prisma.TransactionClient,
  casaId: number,
  mes: string,
): Promise<number> {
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

/**
 * Muda o percentual de um mês sem mudar os outros. Mês sem percentual herda o
 * anterior: ao mudar um mês passado, o seguinte é fixado com o valor que já
 * tinha, e todos depois dele continuam iguais. Do mês atual em diante, os meses
 * ainda sem percentual acompanham o novo valor.
 */
export async function mudarPercentual(
  banco: Banco,
  casaId: number,
  mes: string,
  percentualDono: number,
  mesAtual: string,
) {
  await naCasaTravada(banco, casaId, async (tx) => {
    if (mes < mesAtual) {
      const seguinte = somarMeses(mes, 1)
      const anterior = await percentualDoMes(tx, casaId, seguinte)
      await tx.percentual.createMany({
        data: [{ casaId, mes: seguinte, percentualDono: anterior }],
        skipDuplicates: true,
      })
    }
    await tx.percentual.upsert({
      where: { casaId_mes: { casaId, mes } },
      create: { casaId, mes, percentualDono },
      update: { percentualDono },
    })
  })
}
