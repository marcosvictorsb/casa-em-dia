import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PercentualRepository } from '@domains/percentual/repository'
import type { Banco } from '@infra/database/banco'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let percentuais: PercentualRepository
let minha: { casaId: number }
let alheia: { casaId: number }

beforeAll(() => {
  banco = prepararBancoDeTeste()
  percentuais = new PercentualRepository(banco)
}, 60_000)

beforeEach(async () => {
  await esvaziar(banco)
  const criarCasa = async (nome: string) => ({
    casaId: (await banco.casa.create({ data: { nome } })).id,
  })
  minha = await criarCasa('Minha casa')
  alheia = await criarCasa('Casa alheia')
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

const gravados = async ({ casaId }: { casaId: number }) => {
  const linhas = await banco.percentual.findMany({ where: { casaId }, orderBy: { mes: 'asc' } })
  return linhas.map(({ mes, percentualDono }) => [mes, percentualDono])
}

describe('PercentualRepository com duas casas', () => {
  it('doMes usa só o que a própria casa gravou', async () => {
    await percentuais.definir(minha, '2026-08', 6000)
    // Mais recente que o meu: apareceria se a consulta não filtrasse a casa
    await percentuais.definir(alheia, '2026-10', 1000)

    expect(await percentuais.doMes(minha, '2026-12')).toBe(6000)
    expect(await percentuais.doMes(alheia, '2026-12')).toBe(1000)
    expect(await percentuais.doMes(alheia, '2026-09')).toBe(7000)
  })

  it('fixar grava na própria casa, mesmo com o mês já gravado na outra', async () => {
    await percentuais.definir(alheia, '2026-10', 1000)

    await percentuais.fixar(minha, '2026-10', 6000)
    await percentuais.fixar(minha, '2026-10', 5000)

    expect(await gravados(minha)).toEqual([['2026-10', 6000]])
    expect(await gravados(alheia)).toEqual([['2026-10', 1000]])
  })

  it('definir troca só o mês da própria casa', async () => {
    await percentuais.definir(alheia, '2026-10', 1000)

    await percentuais.definir(minha, '2026-10', 6000)
    await percentuais.definir(minha, '2026-10', 5000)

    expect(await gravados(minha)).toEqual([['2026-10', 5000]])
    expect(await gravados(alheia)).toEqual([['2026-10', 1000]])
  })
})
