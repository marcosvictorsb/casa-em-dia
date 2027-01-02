import type { DadosDoLancamento } from '@domains/lancamentos/entity'
import type { ILancamentoRepository } from '@domains/lancamentos/interfaces'
import type { Pessoa } from '@financeiro/dominio'
import { idDoPagador } from '@infra/database/pagador'
import { contasFixasVisiveis, filtroDoUsuario } from '@infra/database/visibilidade'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.LancamentoInclude

/**
 * Lançamentos. Toda consulta filtra pelo usuário do token. Recebe a conexão
 * normal ou a de uma transação em andamento.
 */
export class LancamentoRepository implements ILancamentoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  /** Os gravados no mês que a pessoa pode ver. */
  async visiveisDoMes(usuario: UsuarioLogado, mes: string) {
    return this.banco.lancamento.findMany({
      where: { AND: [{ mes }, await filtroDoUsuario(this.banco, usuario)] },
      include: comPagador,
      orderBy: [{ data: 'asc' }, { id: 'asc' }],
    })
  }

  /** Contas fixas visíveis que ainda não viraram lançamento no mês. */
  async contasAPrever(usuario: UsuarioLogado, mes: string, percentualDono: number) {
    return this.banco.contaFixa.findMany({
      where: {
        AND: [
          contasFixasVisiveis(usuario, percentualDono),
          // Mês já registrado (gerado ou pulado) não se repete
          { ativa: true, mesInicio: { lte: mes }, meses: { none: { mes } } },
        ],
      },
      include: comPagador,
      orderBy: { id: 'asc' },
    })
  }

  /** Sem filtro de visibilidade, de propósito: ver a interface. */
  async parceladosDaCasa({ casaId }: UsuarioLogado) {
    return this.banco.lancamento.findMany({
      where: { casaId, parcelaNumero: { not: null } },
      include: comPagador,
      orderBy: { id: 'asc' },
    })
  }

  async buscarVisivel(usuario: UsuarioLogado, id: number) {
    return this.banco.lancamento.findFirst({
      where: { AND: [{ id }, await filtroDoUsuario(this.banco, usuario)] },
      select: { pagoPorId: true, mes: true, contaFixaId: true },
    })
  }

  /**
   * Trava a linha até o fim da transação e devolve o que a pessoa vê dela, ou
   * nulo. Usar dentro de transação ReadCommitted, para reler o que mudou.
   */
  async travarVisivel(usuario: UsuarioLogado, id: number) {
    await this.banco.$queryRaw`
      SELECT id FROM lancamentos WHERE id = ${id} AND casa_id = ${usuario.casaId} FOR UPDATE`
    return this.banco.lancamento.findFirst({
      where: { AND: [{ id }, await filtroDoUsuario(this.banco, usuario)] },
      select: {
        pagoPorId: true,
        contaFixaId: true,
        chaveImportacao: true,
        valorCentavos: true,
        mes: true,
      },
    })
  }

  /** Só muda o vínculo, e só no que a pessoa pagou. */
  async vincularContaFixa(
    { id: pagoPorId, casaId }: UsuarioLogado,
    id: number,
    contaFixaId: number,
  ) {
    await this.banco.lancamento.update({
      where: { id, casaId, pagoPorId },
      data: { contaFixaId },
    })
  }

  async visiveisPorIds(usuario: UsuarioLogado, ids: number[]) {
    return this.banco.lancamento.findMany({
      where: { AND: [{ id: { in: ids } }, await filtroDoUsuario(this.banco, usuario)] },
      select: { pagoPorId: true },
    })
  }

  /** Só depois de gravar: filtra pela casa. */
  async buscar({ casaId }: UsuarioLogado, id: number) {
    return this.banco.lancamento.findUniqueOrThrow({
      where: { id, casaId },
      include: comPagador,
    })
  }

  idDoPagador(usuario: UsuarioLogado, pagador: Pessoa) {
    return idDoPagador(this.banco, usuario, pagador)
  }

  async criar({ casaId }: UsuarioLogado, dados: DadosDoLancamento) {
    return this.banco.lancamento.create({
      data: { ...dados, casaId },
      include: comPagador,
    })
  }

  // O pagador entra no filtro para a troca ser atômica com a permissão
  async atualizarDoPagador(
    { id: pagoPorId, casaId }: UsuarioLogado,
    id: number,
    dados: DadosDoLancamento,
  ) {
    const { count } = await this.banco.lancamento.updateMany({
      where: { id, casaId, pagoPorId },
      data: dados,
    })
    return count > 0
  }

  async excluirDoPagador({ id: pagoPorId, casaId }: UsuarioLogado, id: number) {
    const { count } = await this.banco.lancamento.deleteMany({
      where: { id, casaId, pagoPorId },
    })
    return count > 0
  }

  /** Devolve quantos excluiu. Para ser tudo ou nada, usar dentro de transação. */
  async excluirVariosDoPagador({ id: pagoPorId, casaId }: UsuarioLogado, ids: number[]) {
    const { count } = await this.banco.lancamento.deleteMany({
      where: { id: { in: ids }, casaId, pagoPorId },
    })
    return count
  }
}
