import { z } from 'zod'
import { LancamentoEntity } from '@domains/lancamentos/entity'
import { MAXIMO } from '@shared/limites'

export const excluirLancamentosLoteSchema = z.object({
  ids: z
    .array(z.int().positive().max(MAXIMO))
    .min(1)
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length <= LancamentoEntity.MAXIMO_EM_LOTE),
})
