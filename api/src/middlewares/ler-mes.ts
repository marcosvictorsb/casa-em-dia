import type { Request, Response } from 'express'
import { z } from 'zod'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'

// Só o mês é aceito. Qualquer id enviado na URL é descartado.
const consulta = z.object({ mes: mesDeReferencia })

export function lerMes(req: Request, res: Response): string | null {
  const lido = consulta.safeParse(req.query)
  if (lido.success) return lido.data.mes
  res.status(400).json({ erro: MENSAGEM_DO_MES })
  return null
}
