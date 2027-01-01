import { z } from 'zod'

export const entrarSchema = z.object({
  email: z.string().trim().toLowerCase().max(191).pipe(z.email()),
  senha: z.string().min(1).max(200),
})
