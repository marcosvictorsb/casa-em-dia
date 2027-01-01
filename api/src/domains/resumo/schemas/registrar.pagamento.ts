import { z } from 'zod'
import { MAXIMO } from '@shared/limites'
import { mesDeReferencia } from '@shared/mes'

// Quem passou e quem recebeu saem do acerto, nunca do corpo
export const registrarPagamentoSchema = z.object({
  mes: mesDeReferencia,
  valor: z.int().min(1).max(MAXIMO),
  /** O que faltava na tela de quem marcou. Se mudou, nada é gravado. */
  faltaVista: z.int().min(1),
  data: z.iso.date().regex(/^20/).optional(),
})
