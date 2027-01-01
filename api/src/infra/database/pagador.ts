import type { Pessoa } from '@financeiro/dominio'
import type { DaCasa } from '@shared/usuario'
import type { Prisma } from '../../gerado/prisma/client'

/** Id do usuário da casa do token que corresponde à pessoa. */
export async function idDoPagador(
  banco: Prisma.TransactionClient,
  { casaId }: DaCasa,
  pagador: Pessoa,
) {
  const { id } = await banco.usuario.findFirstOrThrow({
    where: { casaId, papel: pagador === 'dono' ? 'DONO' : 'OUTRA' },
    select: { id: true },
  })
  return id
}
