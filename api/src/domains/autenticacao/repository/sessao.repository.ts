import type { ChaveDaSessao, SessaoEntity } from '@domains/autenticacao/entity'
import type { ISessaoRepository } from '@domains/autenticacao/interfaces'
import type { Banco } from '@infra/database/banco'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import type { Prisma } from '../../../gerado/prisma/client'

export class SessaoRepository implements ISessaoRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  async abrir({ id, usuarioId, expiraEm }: SessaoEntity) {
    // Aproveita o login para limpar as sessões vencidas da própria pessoa
    await this.banco.sessao.deleteMany({ where: { usuarioId, expiraEm: { lte: new Date() } } })
    await this.banco.sessao.create({ data: { id, usuarioId, expiraEm } })
  }

  async usuarioEmVigor({ id, usuarioId }: ChaveDaSessao) {
    const sessao = await this.banco.sessao.findFirst({
      where: { id, usuarioId, expiraEm: { gt: new Date() } },
      select: {
        usuario: { select: { id: true, casaId: true, papel: true, nome: true, email: true } },
      },
    })
    return sessao?.usuario ?? null
  }

  async encerrar({ id, usuarioId }: ChaveDaSessao) {
    await this.banco.sessao.deleteMany({ where: { id, usuarioId } })
  }

  async descartar(id: string) {
    await this.banco.sessao.deleteMany({ where: { id } })
  }

  async encerrarTodas(usuarioId: number) {
    await this.banco.sessao.deleteMany({ where: { usuarioId } })
  }
}

/** Fora de transação, abrir a sessão se repete em deadlock. */
export class SessaoRepositoryForaDeTransacao extends SessaoRepository {
  constructor(banco: Banco) {
    super(banco)
  }

  override abrir(sessao: SessaoEntity) {
    return repetirEmDeadlock(() => super.abrir(sessao))
  }
}
