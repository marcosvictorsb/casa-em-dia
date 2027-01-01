import { z } from 'zod'

/** Regra de toda senha nova, na criação dos usuários e na troca. */
export const senhaNova = z.string().min(10).max(200)
