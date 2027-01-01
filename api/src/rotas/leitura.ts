import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { CATEGORIAS, NOMES_DAS_FORMAS } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'

export const mesDeReferencia = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)

// Só o mês é aceito. Qualquer id enviado na URL é descartado.
const consulta = z.object({ mes: mesDeReferencia })

export function lerMes(req: Request, res: Response): string | null {
  const lido = consulta.safeParse(req.query)
  if (lido.success) return lido.data.mes
  res.status(400).json({ erro: 'Informe o mês no formato AAAA-MM' })
  return null
}

export function rotasDeLeitura(banco: Banco, sessao: ReturnType<typeof criarSessao>) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  // Só nome e papel: e-mail e dados privados da outra pessoa não saem daqui
  rotas.get('/pessoas', login, async (_req, res) => {
    const { casaId } = res.locals.usuario as UsuarioLogado
    const pessoas = await banco.usuario.findMany({
      where: { casaId },
      select: { nome: true, papel: true },
      orderBy: { papel: 'asc' },
    })
    res.json(pessoas.map(({ nome, papel }) => ({ nome, pessoa: pessoaDoPapel(papel) })))
  })

  rotas.get('/opcoes', login, (_req, res) => {
    res.json({ categorias: CATEGORIAS, formasPagamento: NOMES_DAS_FORMAS })
  })

  return rotas
}
