import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Banco } from '@infra/database/banco'
import { criarTransacaoDaCasa } from '@infra/database/transacao'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let casaId: number

beforeAll(() => {
  banco = prepararBancoDeTeste()
})
beforeEach(async () => {
  await esvaziar(banco)
  casaId = (await banco.casa.create({ data: { nome: 'Casa de teste' } })).id
})
afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

const transacao = () =>
  criarTransacaoDaCasa(banco, (tx) => ({
    percentuais: {
      gravar: (mes: string) =>
        tx.percentual.create({ data: { casaId, mes, percentualDono: 7000 } }),
    },
  }))

describe('transação com a casa travada', () => {
  it('grava o bloco e devolve o resultado', async () => {
    const resultado = await transacao().executar(casaId, async ({ percentuais }) => {
      await percentuais.gravar('2026-12')
      return 'pronto'
    })
    expect(resultado).toBe('pronto')
    expect(await banco.percentual.count()).toBe(1)
  })

  it('desfaz tudo que os repositories gravaram se o bloco falha', async () => {
    const falha = transacao().executar(casaId, async ({ percentuais }) => {
      await percentuais.gravar('2026-12')
      throw new Error('falha de teste')
    })
    await expect(falha).rejects.toThrow('falha de teste')
    expect(await banco.percentual.count()).toBe(0)
  })

  it('faz um bloco por vez na mesma casa', async () => {
    const ordem: string[] = []
    let liberar!: () => void
    const porta = new Promise<void>((resolve) => (liberar = resolve))
    let entrou!: () => void
    const dentro = new Promise<void>((resolve) => (entrou = resolve))

    const primeiro = transacao().executar(casaId, async () => {
      entrou()
      await porta
      ordem.push('primeiro')
    })
    await dentro
    const segundo = transacao().executar(casaId, async () => void ordem.push('segundo'))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(ordem).toEqual([])

    liberar()
    await Promise.all([primeiro, segundo])
    expect(ordem).toEqual(['primeiro', 'segundo'])
  })
})
