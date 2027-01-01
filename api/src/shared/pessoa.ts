import type { Pessoa } from '@financeiro/dominio'
import type { Papel } from '../gerado/prisma/client'

export const pessoaDoPapel = (papel: Papel): Pessoa => (papel === 'DONO' ? 'dono' : 'outra')
