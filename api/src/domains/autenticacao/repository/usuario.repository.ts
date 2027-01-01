import type { NovoUsuario } from '@domains/autenticacao/entity'
import type { IUsuarioRepository } from '@domains/autenticacao/interfaces'
import type { Prisma } from '../../../gerado/prisma/client'

/** Contas e senhas. O `id` vem sempre do token ou da conta que acabou de entrar. */
export class UsuarioRepository implements IUsuarioRepository {
  constructor(private banco: Prisma.TransactionClient) {}

  porEmail(email: string) {
    return this.banco.usuario.findUnique({ where: { email } })
  }

  porId(id: number) {
    return this.banco.usuario.findUnique({ where: { id } })
  }

  async senhaHashDe(id: number) {
    const { senhaHash } = await this.banco.usuario.findUniqueOrThrow({ where: { id } })
    return senhaHash
  }

  async trocarSenha(id: number, hashAtual: string, hashNovo: string) {
    const { count } = await this.banco.usuario.updateMany({
      where: { id, senhaHash: hashAtual },
      data: { senhaHash: hashNovo },
    })
    return count > 0
  }

  contar() {
    return this.banco.usuario.count()
  }

  async criarCasa(nome: string, usuarios: NovoUsuario[]) {
    // Escrita aninhada: o Prisma grava tudo em uma transação
    await this.banco.casa.create({ data: { nome, usuarios: { create: usuarios } } })
  }
}
