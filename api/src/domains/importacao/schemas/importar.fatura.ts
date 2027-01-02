import { z } from 'zod'
import { camposDoGasto } from '@shared/gasto/campos'
import { previsualizarFaturaSchema } from './previsualizar.fatura'

// Data, valor e descrição não são aceitos: saem sempre do arquivo relido
export const importarFaturaSchema = previsualizarFaturaSchema.extend({
  itens: z.array(
    z.object({
      chave: z.string(),
      incluir: z.boolean(),
      divisao: camposDoGasto.divisao.optional(),
      /** Conta fixa que este item paga. Com ela, a divisão enviada não vale. */
      contaFixaId: z.number().int().optional(),
    }),
  ),
})
