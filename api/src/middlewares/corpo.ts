import type { Response } from 'express'
import type { z } from 'zod'
import { recusar } from '@protocols/recusar'

/** Valida o corpo do pedido, ou responde o erro com os campos e devolve nulo. */
export function lerCorpo<T>(esquema: z.ZodType<T>, recebido: unknown, erro: string, res: Response) {
  const lido = esquema.safeParse(recebido)
  if (lido.success) return lido.data
  const campos = [...new Set(lido.error.issues.map((problema) => problema.path.join('.')))]
  return recusar(res, erro, campos)
}
