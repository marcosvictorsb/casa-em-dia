import { z } from 'zod'
import { MAXIMO } from '@shared/limites'
import { mesDeReferencia } from '@shared/mes'

// Usado ao criar e ao atualizar. Campos a mais (id, usuarioId...) são descartados
export const reservaSchema = z.object({
  mes: mesDeReferencia,
  descricao: z.string().trim().min(1).max(200),
  valorCentavos: z.int().min(1).max(MAXIMO),
})
