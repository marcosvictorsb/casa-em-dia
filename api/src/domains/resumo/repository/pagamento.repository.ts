import type { DadosDoPagamento } from '@domains/resumo/entity'
import type { IPagamentoRepository } from '@domains/resumo/interfaces'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

/**
 * Pagamentos do acerto. Toda consulta filtra pela casa do usuário do token, e só
 * quem recebe registra e desfaz: quem passou o dinheiro é sempre a outra pessoa.
 * Recebe a conexão normal ou a de uma transação em andamento.
 */
export class PagamentoRepository implements IPagamentoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async doMes({ casaId }: UsuarioLogado, mes: string) {
    return this.banco.pagamentoAcerto.findMany({
      where: { casaId, mes },
      select: {
        id: true,
        deId: true,
        de: { select: { papel: true } },
        valorCentavos: true,
        pagoEm: true,
      },
      orderBy: [{ pagoEm: 'asc' }, { id: 'asc' }],
    })
  }

  async registrarRecebido(
    { id, casaId }: UsuarioLogado,
    { mes, valorCentavos, pagoEm }: DadosDoPagamento,
  ) {
    const pagante = await this.banco.usuario.findFirstOrThrow({
      where: { casaId, id: { not: id } },
      select: { id: true },
    })
    const criado = await this.banco.pagamentoAcerto.create({
      data: { casaId, deId: pagante.id, mes, valorCentavos, pagoEm },
      select: { id: true },
    })
    return criado.id
  }

  async buscarDaCasa({ casaId }: UsuarioLogado, id: number) {
    return this.banco.pagamentoAcerto.findFirst({
      where: { id, casaId },
      select: { deId: true },
    })
  }

  async excluirRecebido({ id: usuarioId, casaId }: UsuarioLogado, id: number) {
    const { count } = await this.banco.pagamentoAcerto.deleteMany({
      where: { id, casaId, deId: { not: usuarioId } },
    })
    return count > 0
  }
}
