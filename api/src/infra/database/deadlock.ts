import { Prisma } from '../../gerado/prisma/client'

function ehDeadlock(erro: unknown) {
  if (!(erro instanceof Prisma.PrismaClientKnownRequestError)) return false
  if (erro.code === 'P2034') return true
  // Em consulta escrita à mão ($queryRaw), o deadlock vem com outro código
  return erro.code === 'P2010' && /1213|deadlock/i.test(`${erro.message} ${JSON.stringify(erro.meta)}`)
}

/** O MySQL pode desfazer uma gravação concorrente por deadlock, e aí basta repetir. */
export async function repetirEmDeadlock<T>(gravar: () => Promise<T>): Promise<T> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await gravar()
    } catch (erro) {
      if (!ehDeadlock(erro) || tentativa === 5) throw erro
    }
  }
}
