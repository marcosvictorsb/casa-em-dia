// Salário e reservas: privados. Toda consulta filtra pelo id do usuário do token.
import { Router, type Response } from 'express'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'
import { naCasaTravada } from '@infra/database/casa-travada'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { lerCorpo } from '@middlewares/corpo'
import { MAXIMO } from '@shared/limites'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'
import { lerMes } from '@middlewares/ler-mes'

const corpoDaRenda = z.object({ valorCentavos: z.int().min(0).max(MAXIMO) })

// Campos a mais (id, usuarioId...) são descartados
const corpoDaReserva = z.object({
  mes: mesDeReferencia,
  descricao: z.string().trim().min(1).max(200),
  valorCentavos: z.int().min(1).max(MAXIMO),
})

const camposDaRenda = { id: true, mes: true, valorCentavos: true } as const
const camposDaReserva = { id: true, mes: true, descricao: true, valorCentavos: true } as const

function lerMesDaRota(texto: unknown, res: Response): string | null {
  const lido = mesDeReferencia.safeParse(texto)
  if (lido.success) return lido.data
  res.status(400).json({ erro: MENSAGEM_DO_MES })
  return null
}

/** Id da URL, ou 0, que não existe no banco. */
function idDaRota(texto: unknown): number {
  const id = Number(texto)
  return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : 0
}

const reservaNaoEncontrada = (res: Response) =>
  res.status(404).json({ erro: 'Reserva não encontrada' })

export function rotasPrivadas(banco: Banco, sessao: ReturnType<typeof criarSessao>) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  rotas.get('/rendas', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const { id } = res.locals.usuario as UsuarioLogado
    res.json(await banco.renda.findMany({ where: { usuarioId: id, mes }, select: camposDaRenda }))
  })

  // Cria ou substitui o salário do mês
  rotas.put('/rendas/:mes', login, async (req, res) => {
    const mes = lerMesDaRota(req.params.mes, res)
    if (!mes) return
    const dados = lerCorpo(corpoDaRenda, req.body, 'Confira o salário', res)
    if (!dados) return
    const { id: usuarioId, casaId } = res.locals.usuario as UsuarioLogado
    // Um de cada vez, para dois envios juntos não tentarem criar o mesmo mês
    const renda = await naCasaTravada(banco, casaId, (tx) =>
      tx.renda.upsert({
        where: { usuarioId_mes: { usuarioId, mes } },
        create: { usuarioId, mes, ...dados },
        update: dados,
        select: camposDaRenda,
      }),
    )
    res.json(renda)
  })

  rotas.delete('/rendas/:mes', login, async (req, res) => {
    const mes = lerMesDaRota(req.params.mes, res)
    if (!mes) return
    const { id: usuarioId } = res.locals.usuario as UsuarioLogado
    const { count } = await banco.renda.deleteMany({ where: { usuarioId, mes } })
    if (count === 0) {
      res.status(404).json({ erro: 'Salário não encontrado' })
      return
    }
    res.status(204).end()
  })

  rotas.get('/reservas', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const { id } = res.locals.usuario as UsuarioLogado
    const reservas = await banco.reserva.findMany({
      where: { usuarioId: id, mes },
      select: camposDaReserva,
      orderBy: { id: 'asc' },
    })
    res.json(reservas)
  })

  rotas.post('/reservas', login, async (req, res) => {
    const dados = lerCorpo(corpoDaReserva, req.body, 'Confira os dados da reserva', res)
    if (!dados) return
    const { id: usuarioId } = res.locals.usuario as UsuarioLogado
    const criada = await banco.reserva.create({
      data: { ...dados, usuarioId },
      select: camposDaReserva,
    })
    res.status(201).json(criada)
  })

  rotas.put('/reservas/:id', login, async (req, res) => {
    const { id: usuarioId } = res.locals.usuario as UsuarioLogado
    const id = idDaRota(req.params.id)
    const dados = lerCorpo(corpoDaReserva, req.body, 'Confira os dados da reserva', res)
    if (!dados) return
    const { count } = await banco.reserva.updateMany({ where: { id, usuarioId }, data: dados })
    if (count === 0) return void reservaNaoEncontrada(res)
    res.json({ id, ...dados })
  })

  rotas.delete('/reservas/:id', login, async (req, res) => {
    const { id: usuarioId } = res.locals.usuario as UsuarioLogado
    const id = idDaRota(req.params.id)
    const { count } = await banco.reserva.deleteMany({ where: { id, usuarioId } })
    if (count === 0) return void reservaNaoEncontrada(res)
    res.status(204).end()
  })

  return rotas
}
