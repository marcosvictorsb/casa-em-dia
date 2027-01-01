import { Prisma } from '../../gerado/prisma/client'

/** O MySQL pode desfazer uma gravação concorrente por deadlock, e aí basta repetir. */
export async function repetirEmDeadlock<T>(gravar: () => Promise<T>): Promise<T> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await gravar()
    } catch (erro) {
      const deadlock = erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2034'
      if (!deadlock || tentativa === 5) throw erro
    }
  }
}
