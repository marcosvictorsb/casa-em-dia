// Importação da fatura do cartão. O arquivo não é guardado nem vai para o log.
import { createHash } from 'node:crypto'
import {
  chaveDaLoja,
  dividir,
  ErroDaFatura,
  lerFaturaInter,
  sugerirDivisao,
  type Divisao,
  type ItemDaFatura,
  type MarcacaoAnterior,
} from '@financeiro/dominio'
import cookieParser from 'cookie-parser'
import express, {
  Router,
  type ErrorRequestHandler,
  type RequestHandler,
  type Response,
} from 'express'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'
import { naCasaTravada } from '@infra/database/casa-travada'
import { percentualDoMes } from '../percentual'
import { pessoaDoPapel } from '@shared/pessoa'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { filtroDoUsuario } from '@infra/database/visibilidade'
import { lerCorpo } from '@middlewares/corpo'
import { recusar } from '@protocols/recusar'
import { camposDoGasto } from '@shared/gasto/campos'
import { colunasDaDivisao, paraDivisao } from '@shared/gasto/divisao'
import { MAXIMO } from '@shared/limites'
import { mesDeReferencia } from './leitura'

const corpoDaPrevia = z.object({
  /** Mês da fatura: é o mês de referência de todos os itens */
  mes: mesDeReferencia,
  texto: z.string().max(500_000),
})

// Data, valor e descrição não são aceitos: saem sempre do arquivo relido
const corpoDaConfirmacao = corpoDaPrevia.extend({
  itens: z.array(
    z.object({
      chave: z.string(),
      incluir: z.boolean(),
      divisao: camposDoGasto.divisao.optional(),
    }),
  ),
})

export function rotasDeImportacao(banco: Banco, sessao: ReturnType<typeof criarSessao>) {
  const rotas = Router()
  // O corpo só é lido depois do login, com um limite maior que o das outras rotas
  const antes: RequestHandler[] = [
    cookieParser(),
    sessao.exigirLogin(banco),
    express.json({ limit: '1mb' }),
  ]

  rotas.post('/importacoes/previa', ...antes, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const dados = lerCorpo(corpoDaPrevia, req.body, 'Confira o mês e o arquivo', res)
    if (!dados) return
    const fatura = lerFatura(dados.texto, res)
    if (!fatura) return

    const importadas = await chavesImportadas(banco, usuario, [...fatura.itens.keys()])
    const historico = await historicoPorLoja(banco, usuario)
    const eu = pessoaDoPapel(usuario.papel)
    res.json({
      mes: dados.mes,
      percentualDono: await percentualDoMes(banco, usuario.casaId, dados.mes),
      ignorados: fatura.ignorados,
      itens: [...fatura.itens].map(([chave, item]) => ({
        chave,
        data: item.data,
        descricao: item.descricao,
        categoria: item.categoria,
        parcela: item.parcela,
        valor: item.valor,
        divisao: sugerirDivisao(
          item.descricao,
          historico.get(chaveDaLoja(item.descricao)) ?? [],
          eu,
        ),
        jaImportado: importadas.has(chave),
      })),
    })
  })

  rotas.post('/importacoes', ...antes, async (req, res) => {
    const usuario = res.locals.usuario as UsuarioLogado
    const dados = lerCorpo(corpoDaConfirmacao, req.body, 'Confira os dados da importação', res)
    if (!dados) return
    const fatura = lerFatura(dados.texto, res)
    if (!fatura) return

    const vistas = new Set<string>()
    for (const { chave } of dados.itens) {
      if (!fatura.itens.has(chave) || vistas.has(chave)) {
        return recusar(res, 'A revisão não confere com o arquivo. Envie o arquivo de novo', [
          'itens',
        ])
      }
      vistas.add(chave)
    }

    const percentualDono = await percentualDoMes(banco, usuario.casaId, dados.mes)
    const soMeu: Divisao = { tipo: usuario.papel === 'DONO' ? 'soDono' : 'soOutra' }
    const escolhidos: { chave: string; item: ItemLido; divisao: Divisao }[] = []
    for (const { chave, incluir, divisao = soMeu } of dados.itens) {
      if (!incluir) continue
      const item = fatura.itens.get(chave)!
      try {
        dividir(item.valor, divisao, percentualDono)
      } catch (erro) {
        return recusar(res, `${item.descricao}: ${(erro as Error).message}`, ['itens'])
      }
      escolhidos.push({ chave, item, divisao })
    }

    // Com a casa travada, duas confirmações ao mesmo tempo não duplicam itens
    const resultado = await naCasaTravada(banco, usuario.casaId, async (tx) => {
      const importadas = await chavesImportadas(
        tx,
        usuario,
        escolhidos.map(({ chave }) => chave),
      )
      const novos = escolhidos.filter(({ chave }) => !importadas.has(chave))
      if (novos.length > 0) {
        await tx.percentual.createMany({
          data: [
            {
              casaId: usuario.casaId,
              mes: dados.mes,
              percentualDono: await percentualDoMes(tx, usuario.casaId, dados.mes),
            },
          ],
          skipDuplicates: true,
        })
        await tx.lancamento.createMany({
          data: novos.map(({ chave, item, divisao }) => ({
            casaId: usuario.casaId,
            pagoPorId: usuario.id,
            importadoPorId: usuario.id,
            chaveImportacao: chave,
            data: new Date(item.data),
            mes: dados.mes,
            descricao: item.descricao,
            categoria: item.categoria,
            formaPagamento: 'CARTAO' as const,
            valorCentavos: item.valor,
            parcelaNumero: item.parcela?.numero ?? null,
            parcelaTotal: item.parcela?.total ?? null,
            ...colunasDaDivisao(divisao),
          })),
        })
      }
      return { importados: novos.length, jaImportados: escolhidos.length - novos.length }
    })
    res.status(201).json({ mes: dados.mes, ...resultado })
  })

  rotas.use(semConteudoNoLog)
  return rotas
}

// A mensagem de um erro do banco pode repetir os itens da fatura
const semConteudoNoLog: ErrorRequestHandler = (erro, _req, _res, next) => {
  next(erro.status ? erro : new Error(`Falha na importação (${erro.code ?? erro.name})`))
}

type ItemLido = Omit<ItemDaFatura, 'chave'>

/**
 * Itens do arquivo pela chave que vai para o banco e para a tela. Itens de valor
 * zero ficam de fora, porque não existe lançamento sem valor.
 */
function lerFatura(texto: string, res: Response) {
  let lidos
  try {
    lidos = lerFaturaInter(texto)
  } catch (erro) {
    if (!(erro instanceof ErroDaFatura)) throw erro
    return recusar(res, erro.message, ['texto'])
  }
  if (lidos.some((item) => Math.abs(item.valor) > MAXIMO)) {
    return recusar(res, 'A fatura tem um valor alto demais', ['texto'])
  }
  const comValor = lidos.filter((item) => item.valor !== 0)
  return {
    ignorados: lidos.length - comValor.length,
    itens: new Map(
      comValor.map(({ chave, descricao, ...item }) => [
        createHash('sha256').update(chave).digest('hex'),
        // O limite da coluna conta caracteres, não unidades UTF-16
        { ...item, descricao: [...descricao].slice(0, 200).join('') },
      ]),
    ),
  }
}

/** Só o que a própria pessoa importou: nada diz sobre a fatura da outra. */
async function chavesImportadas(
  banco: Pick<Banco, 'lancamento'>,
  usuario: UsuarioLogado,
  chaves: string[],
) {
  const achados = await banco.lancamento.findMany({
    where: {
      casaId: usuario.casaId,
      importadoPorId: usuario.id,
      chaveImportacao: { in: chaves },
    },
    select: { chaveImportacao: true },
  })
  return new Set(achados.map((lancamento) => lancamento.chaveImportacao))
}

/** Como a pessoa já viu cada loja marcada, só nos lançamentos que ela pode ver. */
async function historicoPorLoja(banco: Banco, usuario: UsuarioLogado) {
  const lancamentos = await banco.lancamento.findMany({
    where: await filtroDoUsuario(banco, usuario),
    select: {
      data: true,
      descricao: true,
      divisao: true,
      parteDonoCentavos: true,
      parteOutraCentavos: true,
    },
  })
  const porLoja = new Map<string, MarcacaoAnterior[]>()
  for (const lancamento of lancamentos) {
    const loja = chaveDaLoja(lancamento.descricao)
    const marcacoes = porLoja.get(loja) ?? []
    marcacoes.push({
      data: lancamento.data.toISOString().slice(0, 10),
      descricao: lancamento.descricao,
      divisao: paraDivisao(lancamento),
    })
    porLoja.set(loja, marcacoes)
  }
  return porLoja
}
