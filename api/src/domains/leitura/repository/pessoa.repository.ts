import type { DaCasa, IPessoaRepository } from '@domains/leitura/interfaces'
import type { Prisma } from '../../../gerado/prisma/client'

export class PessoaRepository implements IPessoaRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  /** Só as pessoas da casa, o dono primeiro. Só nome e papel saem do banco. */
  async daCasa({ casaId }: DaCasa) {
    return this.banco.usuario.findMany({
      where: { casaId },
      select: { nome: true, papel: true },
      orderBy: { papel: 'asc' },
    })
  }
}
