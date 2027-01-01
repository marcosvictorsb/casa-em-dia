import { PercentualEntity } from '@domains/percentual/entity'
import type {
  DaCasa,
  IPercentualRepository,
  IPercentualRepositoryForaDeTransacao,
} from '@domains/percentual/interfaces'
import type { Banco } from '@infra/database/banco'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import type { Prisma } from '../../../gerado/prisma/client'

/** Recebe a conexão normal ou a de uma transação em andamento. */
export class PercentualRepository implements IPercentualRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  /**
   * Mês ainda sem percentual usa o do anterior mais recente. Só consulta: olhar
   * um mês não o fixa.
   */
  async doMes({ casaId }: DaCasa, mes: string) {
    const gravado = await this.banco.percentual.findFirst({
      where: { casaId, mes: { lte: mes } },
      orderBy: { mes: 'desc' },
    })
    return gravado?.percentualDono ?? PercentualEntity.INICIAL
  }

  /**
   * Grava o percentual do mês, para que mudanças em meses anteriores não o
   * alterem mais. Não muda um valor já gravado. Usar dentro de transação.
   */
  async fixar({ casaId }: DaCasa, mes: string, percentualDono: number) {
    await this.banco.percentual.createMany({
      data: [{ casaId, mes, percentualDono }],
      skipDuplicates: true,
    })
  }

  /** Grava o percentual do mês, trocando o que houver. */
  async definir({ casaId }: DaCasa, mes: string, percentualDono: number) {
    await this.banco.percentual.upsert({
      where: { casaId_mes: { casaId, mes } },
      create: { casaId, mes, percentualDono },
      update: { percentualDono },
    })
  }
}

/**
 * Exige a conexão normal: uma transação não serve, porque depois de um deadlock
 * ela já foi desfeita e só pode ser repetida inteira.
 */
export class PercentualRepositoryForaDeTransacao
  extends PercentualRepository
  implements IPercentualRepositoryForaDeTransacao
{
  constructor(conexao: Banco) {
    super(conexao)
  }

  /** `fixar` que, com pedidos ao mesmo tempo, repete o que o banco desfizer. */
  async fixarComRepeticao(usuario: DaCasa, mes: string, percentualDono: number) {
    await repetirEmDeadlock(() => this.fixar(usuario, mes, percentualDono))
  }
}
