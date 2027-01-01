import { z } from 'zod'
import { MAXIMO } from '@shared/limites'

export const salvarRendaSchema = z.object({
  valorCentavos: z.int().min(0).max(MAXIMO),
})
