import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { ItemImportado } from '@domains/importacao/interfaces'
import { ImportacaoRepository } from '@domains/importacao/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let importacoes: ImportacaoRepository
/** Duas casas, cada uma com o dono e a outra pessoa. */
let casas: { dono: UsuarioLogado; outra: UsuarioLogado }[]

const MES = '2026-12'
const CHAVE = 'a'.repeat(64)

beforeAll(() => {
  banco = prepararBancoDeTeste()
  importacoes = new ImportacaoRepository(banco)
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

const item = (tipo: 'soDono' | 'soOutra', chave = CHAVE): ItemImportado => ({
  chave,
  item: {
    data: '2026-12-15',
    descricao: 'LOJA INVENTADA',
    categoria: 'Supermercado',
    parcela: { numero: 2, total: 10 },
    valor: 1000,
  },
  divisao: { tipo },
})

describe.each([
  ['dono', 'outra', 'soDono'],
  ['outra', 'dono', 'soOutra'],
] as const)('repository da importação: %s', (eu, ela, meu) => {
  it('grava em nome da pessoa, no cartão, e só ela reconhece e vê', async () => {
    const [casa, vizinha] = [casas[0]!, casas[1]!]
    await importacoes.gravar(casa[eu], MES, [item(meu)])

    expect(await banco.lancamento.findMany()).toMatchObject([
      {
        casaId: casa[eu].casaId,
        pagoPorId: casa[eu].id,
        importadoPorId: casa[eu].id,
        chaveImportacao: CHAVE,
        formaPagamento: 'CARTAO',
        mes: MES,
        parcelaNumero: 2,
        parcelaTotal: 10,
      },
    ])
    expect(await importacoes.chavesImportadas(casa[eu], [CHAVE])).toEqual(new Set([CHAVE]))
    expect(await importacoes.historico(casa[eu])).toHaveLength(1)
    for (const alheio of [casa[ela], vizinha[eu], vizinha[ela]]) {
      expect(await importacoes.chavesImportadas(alheio, [CHAVE])).toEqual(new Set())
      expect(await importacoes.historico(alheio)).toEqual([])
    }
  })

  it('o índice único impede a mesma chave para a mesma pessoa, sem gravar parte', async () => {
    const casa = casas[0]!
    await importacoes.gravar(casa[eu], MES, [item(meu)])
    await expect(
      importacoes.gravar(casa[eu], MES, [item(meu, 'b'.repeat(64)), item(meu)]),
    ).rejects.toMatchObject({ code: 'P2002' })
    expect(await banco.lancamento.count()).toBe(1)
    // A mesma fatura pode ser da outra pessoa
    await importacoes.gravar(casa[ela], MES, [item(meu)])
    expect(await banco.lancamento.count()).toBe(2)
  })

  it('só oferece e vincula as contas que a própria pessoa paga', async () => {
    const [casa, vizinha] = [casas[0]!, casas[1]!]
    const { id } = await banco.contaFixa.create({
      data: {
        casaId: casa[eu].casaId,
        pagoPorId: casa[eu].id,
        descricao: 'Conta ficticia',
        categoria: 'Serviços',
        formaPagamento: 'PIX',
        valorCentavos: 900,
        divisao: 'MEIO',
        diaVencimento: 5,
        mesInicio: MES,
      },
    })
    const [conta] = await importacoes.contasDoMes(casa[eu], MES)
    expect(conta).toMatchObject({ id, lancamentoId: null, valor: 900, descricaoNaFatura: null })
    for (const alheio of [casa[ela], vizinha[eu], vizinha[ela]]) {
      expect(await importacoes.contasDoMes(alheio, MES)).toEqual([])
    }
    // Antes do início não é candidata
    expect(await importacoes.contasDoMes(casa[eu], '2026-11')).toEqual([])

    const vinculado = { ...item(meu), conta: conta! }
    await importacoes.vincular(casa[eu], MES, [vinculado])
    expect(await banco.lancamento.findMany()).toMatchObject([
      { contaFixaId: id, pagoPorId: casa[eu].id, descricaoNaFatura: 'LOJA INVENTADA' },
    ])
    expect(await banco.contaFixaMes.count()).toBe(1)
    expect(await importacoes.contasDoMes(casa[eu], MES)).toEqual([])
    expect(await importacoes.contasDoMes(casa[eu], '2027-01')).toMatchObject([
      { id, descricaoNaFatura: 'LOJA INVENTADA' },
    ])
  })
})
