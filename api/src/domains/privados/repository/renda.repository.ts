import type { IRendaRepository } from '@domains/privados/interfaces'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

const campos = { id: true, mes: true, valorCentavos: true } as const

/** Salários. Toda consulta filtra pelo id do usuário do token. */
export class RendaRepository implements IRendaRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async doMes({ id: usuarioId }: UsuarioLogado, mes: string) {
    return this.banco.renda.findMany({
      where: { usuarioId, mes },
      select: campos,
    })
  }

  async ultimaAte({ id: usuarioId }: UsuarioLogado, mes: string) {
    return this.banco.renda.findFirst({
      where: { usuarioId, mes: { lte: mes } },
      orderBy: { mes: 'desc' },
      select: campos,
    })
  }

  async salvar({ id: usuarioId }: UsuarioLogado, mes: string, valorCentavos: number) {
    return this.banco.renda.upsert({
      where: { usuarioId_mes: { usuarioId, mes } },
      create: { usuarioId, mes, valorCentavos },
      update: { valorCentavos },
      select: campos,
    })
  }

  async excluir({ id: usuarioId }: UsuarioLogado, mes: string) {
    const { count } = await this.banco.renda.deleteMany({
      where: { usuarioId, mes },
    })
    return count > 0
  }
}
