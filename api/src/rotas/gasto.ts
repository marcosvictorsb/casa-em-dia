// O que lançamentos e contas fixas têm em comum: campos, divisão e permissão.
import { dividir, type Divisao } from '@financeiro/dominio'
import type { Response } from 'express'
import { z } from 'zod'
import type { Banco } from '../banco'
import type { TipoDivisao } from '../gerado/prisma/client'
import { CATEGORIAS, FORMAS_PAGAMENTO, NOMES_DAS_FORMAS } from '../opcoes'
import { pessoaDoPapel } from '../pessoa'
import type { UsuarioLogado } from '../sessao'

/** Maior valor que cabe na coluna inteira do banco. */
export const MAXIMO = 2_147_483_647
const centavos = z.int().min(-MAXIMO).max(MAXIMO)

export const camposDoGasto = {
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
}

type Gasto = z.infer<z.ZodObject<typeof camposDoGasto>>

const TIPOS = {
  proporcional: 'PROPORCIONAL',
  meio: 'MEIO',
  soDono: 'SO_DONO',
  soOutra: 'SO_OUTRA',
  personalizado: 'PERSONALIZADO',
} as const

export function recusar(res: Response, erro: string, campos?: string[]): null {
  res.status(400).json({ erro, campos })
  return null
}

export function lerCorpo<T>(esquema: z.ZodType<T>, recebido: unknown, erro: string, res: Response) {
  const lido = esquema.safeParse(recebido)
  if (lido.success) return lido.data
  const campos = [...new Set(lido.error.issues.map((problema) => problema.path.join('.')))]
  return recusar(res, erro, campos)
}

/**
 * Confere a divisão e a regra de que ninguém cria o que não poderia ver, e
 * devolve as colunas a gravar. Responde o erro e devolve nulo se não puder.
 */
export async function colunasDoGasto(
  banco: Banco,
  usuario: UsuarioLogado,
  dados: Gasto,
  percentualDono: number,
  res: Response,
) {
  const divisao: Divisao = dados.divisao
  let partes
  try {
    partes = dividir(dados.valor, divisao, percentualDono)
  } catch (erro) {
    return recusar(res, (erro as Error).message, ['divisao'])
  }

  const eu = pessoaDoPapel(usuario.papel)
  // Quem paga sempre vê. Pago pela outra pessoa, só com parte minha.
  if (dados.pagoPor !== eu && partes[eu] === 0) {
    return recusar(res, 'Você precisa ter parte em um gasto pago pela outra pessoa', ['divisao'])
  }

  const pagador = await banco.usuario.findFirstOrThrow({
    where: { casaId: usuario.casaId, papel: dados.pagoPor === 'dono' ? 'DONO' : 'OUTRA' },
    select: { id: true },
  })
  return {
    pagoPorId: pagador.id,
    descricao: dados.descricao,
    categoria: dados.categoria,
    formaPagamento: FORMAS_PAGAMENTO[dados.formaPagamento],
    valorCentavos: dados.valor,
    ...colunasDaDivisao(divisao),
  }
}

export function colunasDaDivisao(divisao: Divisao) {
  return {
    divisao: TIPOS[divisao.tipo],
    parteDonoCentavos: divisao.tipo === 'personalizado' ? divisao.parteDono : null,
    parteOutraCentavos: divisao.tipo === 'personalizado' ? divisao.parteOutra : null,
  }
}

export function paraDivisao(gasto: {
  divisao: TipoDivisao
  parteDonoCentavos: number | null
  parteOutraCentavos: number | null
}): Divisao {
  switch (gasto.divisao) {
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
        parteDono: gasto.parteDonoCentavos!,
        parteOutra: gasto.parteOutraCentavos!,
      }
  }
}

/**
 * Id da URL que a pessoa pode alterar. `buscar` precisa usar o filtro de
 * visibilidade: invisível responde 404, como se não existisse. Visível mas pago
 * pelo outro, 403.
 */
export async function idEditavel(
  usuario: UsuarioLogado,
  texto: unknown,
  buscar: (id: number) => Promise<{ pagoPorId: number } | null>,
  mensagens: { naoEncontrado: string; proibido: string },
  res: Response,
): Promise<number | null> {
  const id = Number(texto)
  const achado = Number.isInteger(id) && id > 0 && id <= MAXIMO ? await buscar(id) : null
  if (!achado) {
    res.status(404).json({ erro: mensagens.naoEncontrado })
    return null
  }
  if (achado.pagoPorId !== usuario.id) {
    res.status(403).json({ erro: mensagens.proibido })
    return null
  }
  return id
}
