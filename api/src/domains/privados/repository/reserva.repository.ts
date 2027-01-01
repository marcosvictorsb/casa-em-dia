import type { DadosDaReserva } from '@domains/privados/entity'
import type { IReservaRepository } from '@domains/privados/interfaces'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

const campos = {
  id: true,
  mes: true,
  descricao: true,
  valorCentavos: true,
} as const

/** Reservas. Toda consulta filtra pelo id do usuário do token. */
export class ReservaRepository implements IReservaRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async doMes({ id: usuarioId }: UsuarioLogado, mes: string) {
    return this.banco.reserva.findMany({
      where: { usuarioId, mes },
      select: campos,
      orderBy: { id: 'asc' },
    })
  }

  async criar({ id: usuarioId }: UsuarioLogado, { mes, descricao, valorCentavos }: DadosDaReserva) {
    return this.banco.reserva.create({
      data: { usuarioId, mes, descricao, valorCentavos },
      select: campos,
    })
  }

  async atualizar(
    { id: usuarioId }: UsuarioLogado,
    id: number,
    { mes, descricao, valorCentavos }: DadosDaReserva,
  ) {
    const { count } = await this.banco.reserva.updateMany({
      where: { id, usuarioId },
      data: { mes, descricao, valorCentavos },
    })
    return count > 0
  }

  async excluir({ id: usuarioId }: UsuarioLogado, id: number) {
    const { count } = await this.banco.reserva.deleteMany({
      where: { id, usuarioId },
    })
    return count > 0
  }
}
