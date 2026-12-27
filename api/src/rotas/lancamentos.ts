import { dividir, type Divisao } from '@financeiro/dominio'
import { Router, type Response } from 'express'
import { z } from 'zod'
import type { Banco } from '../banco'
import type { Lancamento, Papel, Prisma } from '../gerado/prisma/client'
import { CATEGORIAS, FORMAS_PAGAMENTO, NOMES_DAS_FORMAS, nomeDaForma } from '../opcoes'
import { fixarPercentual, percentualDoMes } from '../percentual'
import { pessoaDoPapel } from '../pessoa'
import type { criarSessao, UsuarioLogado } from '../sessao'
import { filtroDoUsuario } from '../visibilidade'
import { lerMes, mesDeReferencia } from './leitura'

/** Maior valor que cabe na coluna inteira do banco. */
const MAXIMO = 2_147_483_647
const centavos = z.int().min(-MAXIMO).max(MAXIMO)

// Campos a mais (id, casaId, pagoPorId...) são descartados
const corpo = z.object({
  data: z.iso.date().regex(/^20/),
  mes: mesDeReferencia.optional(),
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
})

const TIPOS = {
  proporcional: 'PROPORCIONAL',
  meio: 'MEIO',
  soDono: 'SO_DONO',
  soOutra: 'SO_OUTRA',
  personalizado: 'PERSONALIZADO',
} as const

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.LancamentoInclude

type ComPagador = Lancamento & { pagoPor: { papel: Papel } }

export function rotasDeLancamentos(banco: Banco, sessao: ReturnType<typeof criarSessao>) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  rotas.get('/lancamentos', login, async (req, res) => {
    const mes = lerMes(req, res)
    if (!mes) return
    const usuario = res.locals.usuario as UsuarioLogado
    const percentualDono = await percentualDoMes(banco, usuario.casaId, mes)
    const lancamentos = await banco.lancamento.findMany({
      where: { AND: [{ mes }, await filtroDoUsuario(banco, usuario)] },
      include: comPagador,
      orderBy: [{ data: 'asc' }, { id: 'asc' }],
    })
    res.json({
      mes,
      percentualDono,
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

  // Substitui o lançamento inteiro
  rotas.put('/lancamentos/:id', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const id = await idEditavel(banco, usuario, req.params.id, res)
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
    const id = await idEditavel(banco, usuario, req.params.id, res)
    if (!id) return
    const { count } = await banco.lancamento.deleteMany({
      where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
    })
    if (count === 0) return naoEncontrado(res)
    res.status(204).end()
  })

  return rotas
}

function naoEncontrado(res: Response) {
  res.status(404).json({ erro: 'Lançamento não encontrado' })
}

/** Invisível responde 404, como se não existisse. Visível mas pago pelo outro, 403. */
async function idEditavel(
  banco: Banco,
  usuario: UsuarioLogado,
  texto: unknown,
  res: Response,
): Promise<number | null> {
  const id = Number(texto)
  const lancamento =
    Number.isInteger(id) && id > 0 && id <= MAXIMO
      ? await banco.lancamento.findFirst({
          where: { AND: [{ id }, await filtroDoUsuario(banco, usuario)] },
          select: { pagoPorId: true },
        })
      : null
  if (!lancamento) {
    naoEncontrado(res)
    return null
  }
  if (lancamento.pagoPorId !== usuario.id) {
    res.status(403).json({ erro: 'Somente quem pagou pode editar ou excluir' })
    return null
  }
  return id
}

/** Valida o corpo e devolve as colunas a gravar, ou responde o erro e devolve nulo. */
async function prepararDados(
  banco: Banco,
  usuario: UsuarioLogado,
  recebido: unknown,
  res: Response,
) {
  const recusar = (erro: string, campos?: string[]) => {
    res.status(400).json({ erro, campos })
    return null
  }

  const lido = corpo.safeParse(recebido)
  if (!lido.success) {
    const campos = [...new Set(lido.error.issues.map((problema) => problema.path.join('.')))]
    return recusar('Confira os dados do lançamento', campos)
  }
  const dados = lido.data
  const mes = dados.mes ?? dados.data.slice(0, 7)
  if (!mesDeReferencia.safeParse(mes).success) return recusar('Confira os dados', ['mes'])

  const percentualDono = await percentualDoMes(banco, usuario.casaId, mes)
  let partes
  try {
    partes = dividir(dados.valor, dados.divisao, percentualDono)
  } catch (erro) {
    return recusar((erro as Error).message, ['divisao'])
  }

  const eu = pessoaDoPapel(usuario.papel)
  // Quem paga sempre vê. Pago pela outra pessoa, só com parte minha.
  if (dados.pagoPor !== eu && partes[eu] === 0) {
    return recusar('Você precisa ter parte em um gasto pago pela outra pessoa', ['divisao'])
  }

  const pagador = await banco.usuario.findFirstOrThrow({
    where: { casaId: usuario.casaId, papel: dados.pagoPor === 'dono' ? 'DONO' : 'OUTRA' },
    select: { id: true },
  })
  const divisao: Divisao = dados.divisao
  // Só depois de tudo validado
  await fixarPercentual(banco, usuario.casaId, mes, percentualDono)
  return {
    pagoPorId: pagador.id,
    data: new Date(dados.data),
    mes,
    descricao: dados.descricao,
    categoria: dados.categoria,
    formaPagamento: FORMAS_PAGAMENTO[dados.formaPagamento],
    valorCentavos: dados.valor,
    divisao: TIPOS[divisao.tipo],
    parteDonoCentavos: divisao.tipo === 'personalizado' ? divisao.parteDono : null,
    parteOutraCentavos: divisao.tipo === 'personalizado' ? divisao.parteOutra : null,
  }
}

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
    podeEditar: lancamento.pagoPorId === usuario.id,
  }
}
