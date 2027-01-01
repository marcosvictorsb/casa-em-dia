import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PagamentoRepository } from '@domains/resumo/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let pagamentos: PagamentoRepository
/** Duas casas, cada uma com o dono e a outra pessoa. */
let casas: { dono: UsuarioLogado; outra: UsuarioLogado }[]

const MES = '2026-12'
const dados = { mes: MES, valorCentavos: 300, pagoEm: new Date('2026-12-10') }

beforeAll(() => {
  banco = prepararBancoDeTeste()
  pagamentos = new PagamentoRepository(banco)
}, 60_000)

beforeEach(async () => {
  await esvaziar(banco)
  casas = []
  for (const numero of [1, 2]) {
    const { id: casaId } = await banco.casa.create({ data: { nome: `Casa ${numero}` } })
    const criar = async (papel: Papel): Promise<UsuarioLogado> => {
      const nome = `${papel} ${numero}`
      const email = `${papel.toLowerCase()}${numero}@exemplo.com`
      const { id } = await banco.usuario.create({
        data: { casaId, nome, papel, email, senhaHash: 'hash-ficticio' },
      })
      return { id, casaId, nome, papel, email }
    }
    casas.push({ dono: await criar('DONO'), outra: await criar('OUTRA') })
  }
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

describe.each([
  ['o dono', 'dono', 'outra'],
  ['a outra pessoa', 'outra', 'dono'],
] as const)('pagamentos recebidos por %s', (_quem, quemRecebe, quemPaga) => {
  let eu: UsuarioLogado
  let pagante: UsuarioLogado
  let vizinhos: UsuarioLogado[]
  let id: number

  beforeEach(async () => {
    const [minha, vizinha] = casas
    eu = minha![quemRecebe]
    pagante = minha![quemPaga]
    vizinhos = [vizinha!.dono, vizinha!.outra]
    id = await pagamentos.registrarRecebido(eu, dados)
  })

  it('grava a outra pessoa da mesma casa como quem passou o dinheiro', async () => {
    const esperado = [
      {
        id,
        deId: pagante.id,
        de: { papel: pagante.papel },
        valorCentavos: 300,
        pagoEm: dados.pagoEm,
      },
    ]
    expect(await pagamentos.doMes(eu, MES)).toStrictEqual(esperado)
    expect(await pagamentos.doMes(pagante, MES)).toStrictEqual(esperado)
    expect(await pagamentos.doMes(eu, '2026-11')).toEqual([])
  })

  it('a outra casa não vê, não busca e não apaga', async () => {
    for (const vizinho of vizinhos) {
      expect(await pagamentos.doMes(vizinho, MES)).toEqual([])
      expect(await pagamentos.buscarDaCasa(vizinho, id)).toBeNull()
      expect(await pagamentos.excluirRecebido(vizinho, id)).toBe(false)
    }
    expect(await pagamentos.doMes(eu, MES)).toHaveLength(1)
  })

  it('só quem recebeu apaga', async () => {
    expect(await pagamentos.buscarDaCasa(pagante, id)).toEqual({ deId: pagante.id })
    expect(await pagamentos.excluirRecebido(pagante, id)).toBe(false)
    expect(await pagamentos.excluirRecebido(eu, id)).toBe(true)
    expect(await pagamentos.doMes(eu, MES)).toEqual([])
  })
})
