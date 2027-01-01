import { z } from 'zod'
import { mesDeReferencia } from '@shared/mes'

export const previsualizarFaturaSchema = z.object({
  /** Mês da fatura: é o mês de referência de todos os itens */
  mes: mesDeReferencia,
  texto: z.string().max(500_000),
})
