import { z } from 'zod'
import { camposDoGasto } from '@shared/gasto/campos'
import { mesDeReferencia } from '@shared/mes'

// Criar e atualizar (que substitui inteiro). Campos a mais (id, casaId, pagoPorId,
// contaFixaId...) são descartados
export const lancamentoSchema = z.object({
  data: z.iso.date().regex(/^20/),
  mes: mesDeReferencia.optional(),
  ...camposDoGasto,
})
