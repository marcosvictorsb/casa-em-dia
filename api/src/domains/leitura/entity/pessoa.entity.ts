import type { Papel } from '../../../gerado/prisma/client'

/** O que uma pessoa da casa pode saber da outra: e-mail e dados privados ficam de fora. */
export interface PessoaEntity {
  nome: string
  papel: Papel
}
