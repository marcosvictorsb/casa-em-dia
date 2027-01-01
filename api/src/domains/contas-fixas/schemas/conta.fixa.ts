import { z } from 'zod'
import { camposDoGasto } from '@shared/gasto/campos'
import { mesDeReferencia } from '@shared/mes'

// Campos a mais (id, casaId, ativa...) são descartados
export const contaFixaSchema = z.object({
  ...camposDoGasto,
  diaVencimento: z.int().min(1).max(31),
  mesInicio: mesDeReferencia,
})
