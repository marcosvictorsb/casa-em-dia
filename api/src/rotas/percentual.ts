import { Router } from 'express'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'
import { gerarLancamentos } from '../geracao'
import { mesEmSaoPaulo } from '@shared/mes'
import { mudarPercentual, percentualDoMes } from '../percentual'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { lerCorpo } from '@middlewares/corpo'
import { recusar } from '@protocols/recusar'
import { lerMes, mesDeReferencia } from './leitura'

// Só digitado. Calcular pelos salários deixaria o dono descobrir o da outra pessoa,
// repetindo o cálculo com valores diferentes do seu
const corpo = z.strictObject({ percentualDono: z.int().min(0).max(10000) })

export function rotasDePercentual(
  banco: Banco,
  sessao: ReturnType<typeof criarSessao>,
  agora: () => Date,
) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  rotas.get('/percentual', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const usuario = res.locals.usuario as UsuarioLogado
    res.json({
      mes,
      percentualDono: await percentualDoMes(banco, usuario.casaId, mes),
      podeEditar: usuario.papel === 'DONO',
    })
  })

  rotas.put('/percentual/:mes', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    if (usuario.papel !== 'DONO') {
      res.status(403).json({ erro: 'Somente o dono da casa pode mudar o percentual' })
      return
    }
    const mes = mesDeReferencia.safeParse(req.params.mes)
    if (!mes.success) return void recusar(res, 'Informe o mês no formato AAAA-MM', ['mes'])
    const dados = lerCorpo(corpo, req.body, 'Confira o percentual', res)
    if (!dados) return

    const { percentualDono } = dados

    const mesAtual = mesEmSaoPaulo(agora())
    // As contas fixas já vencidas entram antes, e os meses delas ficam fixados
    await gerarLancamentos(banco, usuario.casaId, mesAtual)
    await mudarPercentual(banco, usuario.casaId, mes.data, percentualDono, mesAtual)
    res.json({ mes: mes.data, percentualDono, podeEditar: true })
  })

  return rotas
}
