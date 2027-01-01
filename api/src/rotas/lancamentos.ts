import { Router, type Response } from 'express'
import { z } from 'zod'
import {
  PercentualRepository,
  PercentualRepositoryForaDeTransacao,
} from '@domains/percentual/repository'
import { makeGerarLancamentosDoMesInteractor } from '@domains/contas-fixas/factories'
import type { Banco } from '@infra/database/banco'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import type { Lancamento, Papel, Prisma } from '../gerado/prisma/client'
import { lancamentosDoMes } from '../lancamentos-do-mes'
import { mesDeReferencia, mesEmSaoPaulo } from '@shared/mes'
import { nomeDaForma } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { filtroDoUsuario } from '@infra/database/visibilidade'
import { lerCorpo } from '@middlewares/corpo'
import { idEditavel } from '@middlewares/id-editavel'
import { recusar } from '@protocols/recusar'
import { camposDoGasto } from '@shared/gasto/campos'
import { colunasDoGasto, recusaDoGasto } from '@shared/gasto/colunas'
import { paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import { lerMes } from '@middlewares/ler-mes'

// Campos a mais (id, casaId, pagoPorId, contaFixaId...) são descartados
const corpo = z.object({
  data: z.iso.date().regex(/^20/),
  mes: mesDeReferencia.optional(),
  ...camposDoGasto,
})

const MAXIMO_EM_LOTE = 2000

const corpoDaExclusao = z.object({
  ids: z
    .array(z.int().positive().max(MAXIMO))
    .min(1)
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length <= MAXIMO_EM_LOTE),
})

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.LancamentoInclude

// Colunas que a resposta não usa e que os previstos não têm
type SoDoBanco =
  | 'id'
  | 'casaId'
  | 'criadoEm'
  | 'importadoPorId'
  | 'chaveImportacao'
  | 'parcelaNumero'
  | 'parcelaTotal'

type ComPagador = Omit<Lancamento, SoDoBanco> & {
  /** Texto nos previstos, que não existem no banco */
  id: number | string
  pagoPor: { papel: Papel }
  previsto?: boolean
}

export function rotasDeLancamentos(
  banco: Banco,
  sessao: ReturnType<typeof criarSessao>,
  agora: () => Date,
) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)
  const geracao = makeGerarLancamentosDoMesInteractor(banco)

  rotas.get('/lancamentos', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const usuario = res.locals.usuario as UsuarioLogado
    const mesAtual = mesEmSaoPaulo(agora())
    // Consultar um mês futuro não grava nada
    if (mes <= mesAtual) await geracao.execute({ casaId: usuario.casaId, mesAtual })
    const percentualDono = await new PercentualRepository(banco).doMes(usuario, mes)
    const lancamentos = await lancamentosDoMes(banco, usuario, mes, percentualDono, mesAtual)
    res.json({
      mes,
      percentualDono,
      previsao: mes > mesAtual,
      lancamentos: lancamentos.map((lancamento) => paraResposta(lancamento, usuario)),
    })
  })

  rotas.post('/lancamentos', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const dados = await prepararDados(banco, usuario, req.body, res)
    if (!dados) return
    const criado = await banco.lancamento.create({
      data: { ...dados, casaId: usuario.casaId },
      include: comPagador,
    })
    res.status(201).json(paraResposta(criado, usuario))
  })

  // Exclui vários de uma vez: ou todos, ou nenhum
  rotas.post('/lancamentos/excluir', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const dados = lerCorpo(corpoDaExclusao, req.body, 'Confira os lançamentos escolhidos', res)
    if (!dados) return
    try {
      res.json({ excluidos: await excluirEmLote(banco, usuario, dados.ids) })
    } catch (erro) {
      if (erro === NAO_VISIVEL) return naoEncontrado(res)
      if (erro === DE_OUTRA_PESSOA) return void res.status(403).json({ erro: SO_QUEM_PAGOU })
      throw erro
    }
  })

  // Substitui o lançamento inteiro
  rotas.put('/lancamentos/:id', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const id = await lancamentoEditavel(banco, usuario, req.params.id, res)
    if (!id) return
    const dados = await prepararDados(banco, usuario, req.body, res)
    if (!dados) return
    // O pagador entra no filtro para a troca ser atômica com a permissão
    const { count } = await banco.lancamento.updateMany({
      where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
      data: dados,
    })
    if (count === 0) return naoEncontrado(res)
    const salvo = await banco.lancamento.findUniqueOrThrow({ where: { id }, include: comPagador })
    res.json(paraResposta(salvo, usuario))
  })

  rotas.delete('/lancamentos/:id', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const id = await lancamentoEditavel(banco, usuario, req.params.id, res)
    if (!id) return
    const { count } = await banco.lancamento.deleteMany({
      where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
    })
    if (count === 0) return naoEncontrado(res)
    res.status(204).end()
  })

  return rotas
}

const SO_QUEM_PAGOU = 'Somente quem pagou pode editar ou excluir'
// Lançados dentro da transação, para desfazer tudo
const NAO_VISIVEL = new Error('Lançamento não visível')
const DE_OUTRA_PESSOA = new Error('Lançamento pago por outra pessoa')

function excluirEmLote(banco: Banco, usuario: UsuarioLogado, ids: number[]) {
  return repetirEmDeadlock(() =>
    banco.$transaction(
      async (tx) => {
        const visiveis = await tx.lancamento.findMany({
          where: { AND: [{ id: { in: ids } }, await filtroDoUsuario(tx, usuario)] },
          select: { pagoPorId: true },
        })
        if (visiveis.length !== ids.length) throw NAO_VISIVEL
        if (visiveis.some(({ pagoPorId }) => pagoPorId !== usuario.id)) throw DE_OUTRA_PESSOA
        const { count } = await tx.lancamento.deleteMany({
          where: { id: { in: ids }, casaId: usuario.casaId, pagoPorId: usuario.id },
        })
        // Outro pedido excluiu ou trocou o pagador depois da conferência
        if (count !== ids.length) throw NAO_VISIVEL
        return count
      },
      { isolationLevel: 'ReadCommitted', maxWait: 10_000 },
    ),
  )
}

function naoEncontrado(res: Response) {
  res.status(404).json({ erro: 'Lançamento não encontrado' })
}

function lancamentoEditavel(banco: Banco, usuario: UsuarioLogado, id: unknown, res: Response) {
  return idEditavel(
    usuario,
    id,
    async (id) =>
      banco.lancamento.findFirst({
        where: { AND: [{ id }, await filtroDoUsuario(banco, usuario)] },
        select: { pagoPorId: true },
      }),
    {
      naoEncontrado: 'Lançamento não encontrado',
      proibido: SO_QUEM_PAGOU,
    },
    res,
  )
}

/** Valida o corpo e devolve as colunas a gravar, ou responde o erro e devolve nulo. */
async function prepararDados(
  banco: Banco,
  usuario: UsuarioLogado,
  recebido: unknown,
  res: Response,
) {
  const dados = lerCorpo(corpo, recebido, 'Confira os dados do lançamento', res)
  if (!dados) return null
  const mes = dados.mes ?? dados.data.slice(0, 7)
  if (!mesDeReferencia.safeParse(mes).success) return recusar(res, 'Confira os dados', ['mes'])

  const percentuais = new PercentualRepositoryForaDeTransacao(banco)
  const percentualDono = await percentuais.doMes(usuario, mes)
  const recusa = recusaDoGasto(usuario, dados, percentualDono)
  if (recusa !== null) return recusar(res, recusa, ['divisao'])
  const pagador = await banco.usuario.findFirstOrThrow({
    where: { casaId: usuario.casaId, papel: dados.pagoPor === 'dono' ? 'DONO' : 'OUTRA' },
    select: { id: true },
  })
  const colunas = colunasDoGasto(dados, pagador.id)
  // Só depois de tudo validado
  await percentuais.fixarComRepeticao(usuario, mes, percentualDono)
  return { ...colunas, data: new Date(dados.data), mes }
}

function paraResposta(lancamento: ComPagador, usuario: UsuarioLogado) {
  return {
    id: lancamento.id,
    data: lancamento.data.toISOString().slice(0, 10),
    mes: lancamento.mes,
    descricao: lancamento.descricao,
    categoria: lancamento.categoria,
    formaPagamento: nomeDaForma(lancamento.formaPagamento),
    valor: lancamento.valorCentavos,
    pagoPor: pessoaDoPapel(lancamento.pagoPor.papel),
    divisao: paraDivisao(lancamento),
    contaFixa: lancamento.contaFixaId !== null,
    previsto: lancamento.previsto ?? false,
    podeEditar: !lancamento.previsto && lancamento.pagoPorId === usuario.id,
  }
}
