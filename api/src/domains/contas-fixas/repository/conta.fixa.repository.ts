import type { DadosDaContaFixa } from '@domains/contas-fixas/entity'
import type { IContaFixaRepository } from '@domains/contas-fixas/interfaces'
import type { Pessoa } from '@financeiro/dominio'
import { idDoPagador } from '@infra/database/pagador'
import { contasFixasVisiveis } from '@infra/database/visibilidade'
import type { UsuarioLogado } from '@shared/usuario'
import type { Prisma } from '../../../gerado/prisma/client'

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.ContaFixaInclude

/** Cadastro das contas fixas. Toda consulta filtra pelo usuário do token. */
export class ContaFixaRepository implements IContaFixaRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async visiveis(usuario: UsuarioLogado, percentualDono: number) {
    return this.banco.contaFixa.findMany({
      where: contasFixasVisiveis(usuario, percentualDono),
      include: comPagador,
      orderBy: [{ diaVencimento: 'asc' }, { descricao: 'asc' }, { id: 'asc' }],
    })
  }

  async buscarVisivel(usuario: UsuarioLogado, percentualDono: number, id: number) {
    return this.banco.contaFixa.findFirst({
      where: { AND: [{ id }, contasFixasVisiveis(usuario, percentualDono)] },
      select: { pagoPorId: true },
    })
  }

  /** Só depois de `buscarVisivel` ou de gravar: filtra pela casa. */
  async buscar({ casaId }: UsuarioLogado, id: number) {
    return this.banco.contaFixa.findUniqueOrThrow({
      where: { id, casaId },
      include: comPagador,
    })
  }

  idDoPagador(usuario: UsuarioLogado, pagador: Pessoa) {
    return idDoPagador(this.banco, usuario, pagador)
  }

  async criar({ casaId }: UsuarioLogado, dados: DadosDaContaFixa) {
    return this.banco.contaFixa.create({
      data: { ...dados, casaId },
      include: comPagador,
    })
  }

  // O pagador entra no filtro para a troca ser atômica com a permissão
  async atualizarDoPagador(
    { id: pagoPorId, casaId }: UsuarioLogado,
    id: number,
    dados: DadosDaContaFixa,
  ) {
    const { count } = await this.banco.contaFixa.updateMany({
      where: { id, casaId, pagoPorId },
      data: dados,
    })
    return count > 0
  }

  async desativarDoPagador({ id: pagoPorId, casaId }: UsuarioLogado, id: number) {
    await this.banco.contaFixa.updateMany({
      where: { id, casaId, pagoPorId },
      data: { ativa: false },
    })
  }
}
