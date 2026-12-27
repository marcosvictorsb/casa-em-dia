import type { Divisao } from '@financeiro/dominio'
import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import type { Banco } from '../banco'
import type { Lancamento, Papel } from '../gerado/prisma/client'
import type { criarSessao, UsuarioLogado } from '../sessao'
import { lancamentosVisiveis } from '../visibilidade'

// Só o mês é aceito. Qualquer id enviado na URL é descartado.
const consulta = z.object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) })

function lerMes(req: Request, res: Response): string | null {
  const lido = consulta.safeParse(req.query)
  if (lido.success) return lido.data.mes
  res.status(400).json({ erro: 'Informe o mês no formato AAAA-MM' })
  return null
}

export function rotasDeLeitura(banco: Banco, sessao: ReturnType<typeof criarSessao>) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  rotas.get('/rendas', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const { id } = res.locals.usuario as UsuarioLogado
    const rendas = await banco.renda.findMany({
      where: { usuarioId: id, mes },
      select: { id: true, mes: true, valorCentavos: true },
    })
    res.json(rendas)
  })

  rotas.get('/reservas', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const { id } = res.locals.usuario as UsuarioLogado
    const reservas = await banco.reserva.findMany({
      where: { usuarioId: id, mes },
      select: { id: true, mes: true, descricao: true, valorCentavos: true },
      orderBy: { id: 'asc' },
    })
    res.json(reservas)
  })

  rotas.get('/lancamentos', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const usuario = res.locals.usuario as UsuarioLogado
    const semMinhaParte = await banco.percentual.findMany({
      where: { casaId: usuario.casaId, mes, percentualDono: usuario.papel === 'DONO' ? 0 : 10000 },
      select: { mes: true },
    })
    const lancamentos = await banco.lancamento.findMany({
      where: {
        AND: [
          { mes },
          lancamentosVisiveis(
            usuario,
            semMinhaParte.map((percentual) => percentual.mes),
          ),
        ],
      },
      include: { pagoPor: { select: { papel: true } } },
      orderBy: [{ data: 'asc' }, { id: 'asc' }],
    })
    res.json(lancamentos.map(paraResposta))
  })

  return rotas
}

const pessoa = (papel: Papel) => (papel === 'DONO' ? 'dono' : 'outra')

function paraDivisao(lancamento: Lancamento): Divisao {
  switch (lancamento.divisao) {
    case 'PROPORCIONAL':
      return { tipo: 'proporcional' }
    case 'MEIO':
      return { tipo: 'meio' }
    case 'SO_DONO':
      return { tipo: 'soDono' }
    case 'SO_OUTRA':
      return { tipo: 'soOutra' }
    case 'PERSONALIZADO':
      // O banco exige as duas partes neste tipo
      return {
        tipo: 'personalizado',
        parteDono: lancamento.parteDonoCentavos!,
        parteOutra: lancamento.parteOutraCentavos!,
      }
  }
}

function paraResposta(lancamento: Lancamento & { pagoPor: { papel: Papel } }) {
  return {
    id: lancamento.id,
    data: lancamento.data.toISOString().slice(0, 10),
    mes: lancamento.mes,
    descricao: lancamento.descricao,
    categoria: lancamento.categoria,
    valor: lancamento.valorCentavos,
    pagoPor: pessoa(lancamento.pagoPor.papel),
    divisao: paraDivisao(lancamento),
  }
}
