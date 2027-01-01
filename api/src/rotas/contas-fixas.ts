import { dividir } from '@financeiro/dominio'
import { Router, type Response } from 'express'
import { z } from 'zod'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Banco } from '@infra/database/banco'
import { gerarLancamentos, reativar } from '../geracao'
import type { ContaFixa, Papel, Prisma } from '../gerado/prisma/client'
import { mesDeReferencia, mesEmSaoPaulo, somarMeses } from '@shared/mes'
import { nomeDaForma } from '@shared/opcoes'
import { pessoaDoPapel } from '@shared/pessoa'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { contasFixasVisiveis } from '@infra/database/visibilidade'
import { lerCorpo } from '@middlewares/corpo'
import { idEditavel } from '@middlewares/id-editavel'
import { camposDoGasto } from '@shared/gasto/campos'
import { colunasDoGasto } from '@shared/gasto/colunas'
import { paraDivisao } from '@shared/gasto/divisao'

// Campos a mais (id, casaId, ativa...) são descartados
const corpo = z.object({
  ...camposDoGasto,
  diaVencimento: z.int().min(1).max(31),
  mesInicio: mesDeReferencia,
})

/** Quanto o início pode ficar no passado: um ano digitado errado criaria centenas de gastos. */
const MESES_PARA_TRAS = 24

function inicioAntigoDemais(res: Response) {
  res.status(400).json({
    erro: `O mês de início pode ser de até ${MESES_PARA_TRAS} meses atrás`,
    campos: ['mesInicio'],
  })
}

const corpoDaSituacao = z.object({ ativa: z.boolean() })

const comPagador = { pagoPor: { select: { papel: true } } } satisfies Prisma.ContaFixaInclude

type ComPagador = ContaFixa & { pagoPor: { papel: Papel } }

export function rotasDeContasFixas(
  banco: Banco,
  sessao: ReturnType<typeof criarSessao>,
  agora: () => Date,
) {
  const rotas = Router()
  const login = sessao.exigirLogin(banco)

  /** Mês atual e o percentual dele, que valem para o cadastro. */
  async function hoje(usuario: UsuarioLogado) {
    const mes = mesEmSaoPaulo(agora())
    const percentualDono = await new PercentualRepository(banco).doMes(usuario, mes)
    return { mes, percentualDono }
  }

  function contaEditavel(
    usuario: UsuarioLogado,
    id: unknown,
    percentualDono: number,
    res: Response,
  ) {
    return idEditavel(
      usuario,
      id,
      (id) =>
        banco.contaFixa.findFirst({
          where: { AND: [{ id }, contasFixasVisiveis(usuario, percentualDono)] },
          select: { pagoPorId: true },
        }),
      {
        naoEncontrado: 'Conta fixa não encontrada',
        proibido: 'Somente quem paga pode editar ou desativar',
      },
      res,
    )
  }

  async function prepararDados(
    usuario: UsuarioLogado,
    recebido: unknown,
    percentualDono: number,
    res: Response,
  ) {
    const dados = lerCorpo(corpo, recebido, 'Confira os dados da conta fixa', res)
    if (!dados) return null
    const colunas = await colunasDoGasto(banco, usuario, dados, percentualDono, res)
    if (!colunas) return null
    return { ...colunas, diaVencimento: dados.diaVencimento, mesInicio: dados.mesInicio }
  }

  const salva = (id: number) =>
    banco.contaFixa.findUniqueOrThrow({ where: { id }, include: comPagador })

  rotas.get('/contas-fixas', login, async (_req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    await gerarLancamentos(banco, usuario.casaId, mesEmSaoPaulo(agora()))
    const { mes, percentualDono } = await hoje(usuario)
    const contas = await banco.contaFixa.findMany({
      where: contasFixasVisiveis(usuario, percentualDono),
      include: comPagador,
      orderBy: [{ diaVencimento: 'asc' }, { descricao: 'asc' }, { id: 'asc' }],
    })
    const respostas = contas.map((conta) => paraResposta(conta, usuario, percentualDono))
    // Só as que entram neste mês: ativas e já iniciadas
    const doMes = respostas.filter((conta) => conta.ativa && conta.mesInicio <= mes)
    res.json({
      mes,
      percentualDono,
      totais: {
        valor: doMes.reduce((soma, conta) => soma + conta.valor, 0),
        minhaParte: doMes.reduce((soma, conta) => soma + conta.minhaParte, 0),
      },
      contas: respostas,
    })
  })

  rotas.post('/contas-fixas', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const { mes, percentualDono } = await hoje(usuario)
    const dados = await prepararDados(usuario, req.body, percentualDono, res)
    if (!dados) return
    if (dados.mesInicio < somarMeses(mes, -MESES_PARA_TRAS)) return inicioAntigoDemais(res)
    const criada = await banco.contaFixa.create({
      data: { ...dados, casaId: usuario.casaId },
      include: comPagador,
    })
    res.status(201).json(paraResposta(criada, usuario, percentualDono))
  })

  // Substitui o cadastro inteiro, sem mudar se está ativa
  rotas.put('/contas-fixas/:id', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const { mes, percentualDono } = await hoje(usuario)
    const id = await contaEditavel(usuario, req.params.id, percentualDono, res)
    if (!id) return
    const dados = await prepararDados(usuario, req.body, percentualDono, res)
    if (!dados) return
    // Um cadastro antigo pode manter o início que tem, mas não recuar mais
    const atual = await banco.contaFixa.findUniqueOrThrow({
      where: { id },
      select: { mesInicio: true },
    })
    const limite = somarMeses(mes, -MESES_PARA_TRAS)
    if (dados.mesInicio < limite && dados.mesInicio < atual.mesInicio) {
      return inicioAntigoDemais(res)
    }
    // O que já venceu é gerado antes, com os valores antigos
    await gerarLancamentos(banco, usuario.casaId, mes, id)
    // O pagador entra no filtro para a troca ser atômica com a permissão
    const { count } = await banco.contaFixa.updateMany({
      where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
      data: dados,
    })
    if (count === 0) {
      res.status(404).json({ erro: 'Conta fixa não encontrada' })
      return
    }
    res.json(paraResposta(await salva(id), usuario, percentualDono))
  })

  rotas.put('/contas-fixas/:id/ativa', login, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const { mes, percentualDono } = await hoje(usuario)
    const id = await contaEditavel(usuario, req.params.id, percentualDono, res)
    if (!id) return
    const dados = lerCorpo(corpoDaSituacao, req.body, 'Informe se a conta está ativa', res)
    if (!dados) return
    if (dados.ativa) {
      await reativar(banco, usuario.casaId, id, mes)
    } else {
      await gerarLancamentos(banco, usuario.casaId, mes, id)
      await banco.contaFixa.updateMany({
        where: { id, casaId: usuario.casaId, pagoPorId: usuario.id },
        data: { ativa: false },
      })
    }
    res.json(paraResposta(await salva(id), usuario, percentualDono))
  })

  return rotas
}

function paraResposta(conta: ComPagador, usuario: UsuarioLogado, percentualDono: number) {
  const divisao = paraDivisao(conta)
  return {
    id: conta.id,
    descricao: conta.descricao,
    categoria: conta.categoria,
    formaPagamento: nomeDaForma(conta.formaPagamento),
    valor: conta.valorCentavos,
    pagoPor: pessoaDoPapel(conta.pagoPor.papel),
    divisao,
    diaVencimento: conta.diaVencimento,
    mesInicio: conta.mesInicio,
    ativa: conta.ativa,
    podeEditar: conta.pagoPorId === usuario.id,
    minhaParte: dividir(conta.valorCentavos, divisao, percentualDono)[pessoaDoPapel(usuario.papel)],
  }
}
