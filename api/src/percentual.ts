import type { Banco } from './banco'
import { Prisma } from './gerado/prisma/client'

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
  await gravarSeFaltar(banco, { casaId, mes, percentualDono })
}

/**
 * Pedidos ao mesmo tempo: o primeiro grava e os outros não mudam nada. O MySQL
 * pode desfazer um deles por deadlock, e aí basta repetir.
 */
async function gravarSeFaltar(banco: Banco, data: Prisma.PercentualCreateManyInput) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      await banco.percentual.createMany({ data: [data], skipDuplicates: true })
      return
    } catch (erro) {
      const deadlock = erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2034'
      if (!deadlock || tentativa === 5) throw erro
    }
  }
}
