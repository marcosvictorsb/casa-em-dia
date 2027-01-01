import { calcularSobra, dividir } from '@financeiro/dominio'
import { Router, type Response } from 'express'
import { z } from 'zod'
import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import { acertoDoMes } from '../acerto-do-mes'
import type { Banco } from '@infra/database/banco'
import { naCasaTravada } from '@infra/database/casa-travada'
import { mesDeReferencia, mesEmSaoPaulo } from '@shared/mes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { lerCorpo } from '@middlewares/corpo'
import { MAXIMO } from '@shared/limites'
import { lerMes } from '@middlewares/ler-mes'

// Quem passou e quem recebeu saem do acerto, nunca do corpo
const corpoDoPagamento = z.object({
  mes: mesDeReferencia,
  valor: z.int().min(1).max(MAXIMO),
  /** O que faltava na tela de quem marcou. Se mudou, nada é gravado. */
  faltaVista: z.int().min(1),
  data: z.iso.date().regex(/^20/).optional(),
})

const hojeEmSaoPaulo = (instante: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(instante)

export function rotasDeResumo(
  banco: Banco,
  sessao: ReturnType<typeof criarSessao>,
  agora: () => Date,
) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  const geracao = makeGerarLancamentosDoMesInteractor(banco)
  const gerar = (usuario: UsuarioLogado, mesAtual: string) =>
    geracao.execute({ casaId: usuario.casaId, mesAtual })

  rotas.get('/resumo', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const usuario = res.locals.usuario as UsuarioLogado
    const mesAtual = mesEmSaoPaulo(agora())
    // Consultar um mês futuro não grava nada
    if (mes <= mesAtual) await gerar(usuario, mesAtual)

    const { gastos, percentualDono, ...doAcerto } = await acertoDoMes(banco, usuario, mes, mesAtual)
    const pessoa = pessoaDoPapel(usuario.papel)
    // Daqui para baixo, só dados do próprio usuário
    const renda = await banco.renda.findFirst({ where: { usuarioId: usuario.id, mes } })
    const reservas = await banco.reserva.findMany({
      where: { usuarioId: usuario.id, mes },
      select: { id: true, mes: true, descricao: true, valorCentavos: true },
      orderBy: { id: 'asc' },
    })
    const salario = renda?.valorCentavos ?? null
    const valoresReservados = reservas.map((reserva) => reserva.valorCentavos)

    res.json({
      mes,
      eu: pessoa,
      percentualDono,
      minhaParte: gastos.reduce(
        (soma, gasto) => soma + dividir(gasto.valor, gasto.divisao, percentualDono)[pessoa],
        0,
      ),
      salario,
      reservas,
      totalReservas: valoresReservados.reduce((soma, valor) => soma + valor, 0),
      sobra:
        salario === null
          ? null
          : calcularSobra({
              pessoa,
              salario,
              gastos,
              percentualDono,
              reservas: valoresReservados,
            }),
      ...doAcerto,
    })
  })

  rotas.post('/acerto/pagamentos', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const dados = lerCorpo(corpoDoPagamento, req.body, 'Confira os dados do pagamento', res)
    if (!dados) return
    const hoje = hojeEmSaoPaulo(agora())
    const data = dados.data ?? hoje
    if (data > hoje) {
      res.status(400).json({ erro: 'A data não pode ser futura', campos: ['data'] })
      return
    }
    const mesAtual = mesEmSaoPaulo(agora())
    if (dados.mes > mesAtual) {
      res.status(409).json({
        erro: 'Este mês ainda é uma previsão. Marque o pagamento quando o mês chegar',
        campos: ['mes'],
      })
      return
    }
    await gerar(usuario, mesAtual)

    // Conferir e gravar com a casa travada, para não registrar em dobro
    const resultado = await naCasaTravada(banco, usuario.casaId, async (tx) => {
      const { saldo, podeMarcarComoPago } = await acertoDoMes(tx, usuario, dados.mes, mesAtual)
      if (saldo.quitado) return { status: 409, erro: 'Não há nada a pagar neste mês' }
      if (!podeMarcarComoPago) {
        return { status: 403, erro: 'Somente quem recebe pode marcar como pago' }
      }
      if (saldo.falta !== dados.faltaVista) {
        return { status: 409, erro: 'O acerto mudou. Confira o valor e tente de novo' }
      }
      if (dados.valor > saldo.falta) {
        return { status: 400, erro: 'O valor é maior do que o que falta', campos: ['valor'] }
      }
      const pagante = await tx.usuario.findFirstOrThrow({
        where: { casaId: usuario.casaId, id: { not: usuario.id } },
        select: { id: true },
      })
      const criado = await tx.pagamentoAcerto.create({
        data: {
          casaId: usuario.casaId,
          deId: pagante.id,
          mes: dados.mes,
          valorCentavos: dados.valor,
          pagoEm: new Date(data),
        },
      })
      return { status: 201, id: criado.id }
    })
    const { status, ...corpo } = resultado
    res.status(status).json(corpo)
  })

  rotas.delete('/acerto/pagamentos/:id', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const id = Number(req.params.id)
    const pagamento =
      Number.isInteger(id) && id > 0 && id <= MAXIMO
        ? await banco.pagamentoAcerto.findFirst({
            where: { id, casaId: usuario.casaId },
            select: { deId: true },
          })
        : null
    if (!pagamento) return naoEncontrado(res)
    if (pagamento.deId === usuario.id) {
      res.status(403).json({ erro: 'Somente quem registrou pode desfazer o pagamento' })
      return
    }
    const { count } = await banco.pagamentoAcerto.deleteMany({
      where: { id, casaId: usuario.casaId, deId: { not: usuario.id } },
    })
    if (count === 0) return naoEncontrado(res)
    res.status(204).end()
  })

  return rotas
}

function naoEncontrado(res: Response) {
  res.status(404).json({ erro: 'Pagamento não encontrado' })
}
