// Campos que lançamentos e contas fixas têm em comum.
import { z } from 'zod'
import { MAXIMO } from '@shared/limites'
import { CATEGORIAS, NOMES_DAS_FORMAS } from '@shared/opcoes'

const centavos = z.int().min(-MAXIMO).max(MAXIMO)

export const camposDoGasto = {
  descricao: z.string().trim().min(1).max(200),
  categoria: z.enum(CATEGORIAS),
  formaPagamento: z.enum(NOMES_DAS_FORMAS),
  valor: centavos.refine((valor) => valor !== 0),
  pagoPor: z.enum(['dono', 'outra']),
  divisao: z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('proporcional') }),
    z.object({ tipo: z.literal('meio') }),
    z.object({ tipo: z.literal('soDono') }),
    z.object({ tipo: z.literal('soOutra') }),
    z.object({ tipo: z.literal('personalizado'), parteDono: centavos, parteOutra: centavos }),
  ]),
}

export type Gasto = z.infer<z.ZodObject<typeof camposDoGasto>>
