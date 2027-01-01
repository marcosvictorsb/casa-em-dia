import type { Papel } from '../gerado/prisma/client'

/** Sempre lido do banco a partir do token. Nunca vem do corpo ou da URL. */
export interface UsuarioLogado {
  id: number
  casaId: number
  papel: Papel
  nome: string
  email: string
}
