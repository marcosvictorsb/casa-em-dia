import { beforeEach, describe, expect, it } from 'vitest'
import { DefinirPercentualInteractor } from '@domains/percentual/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../mocks/percentual.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let percentuais: PercentualRepositoryMock
let interactor: DefinirPercentualInteractor
/** O que o interactor fez, na ordem. */
let passos: string[]

beforeEach(async () => {
  percentuais = new PercentualRepositoryMock()
  passos = []
  interactor = new DefinirPercentualInteractor({
    transacao: {
      executar: (casaId, bloco) => {
        passos.push(`trava a casa ${casaId}`)
        return bloco({ percentuais })
      },
    },
    gerarLancamentos: async (casaId, mesAtual) => {
      passos.push(`gera a casa ${casaId} até ${mesAtual}`)
    },
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
  await percentuais.definir(dono, '2026-01', 6000)
})

const definir = (mes: unknown, corpo: unknown, usuario = dono) =>
  interactor.execute({ usuario, mes, corpo })

describe('definir percentual', () => {
  it('no mês atual, grava só ele', async () => {
    expect(await definir('2026-12', { percentualDono: 5500 })).toEqual({
      status: 200,
      body: { mes: '2026-12', percentualDono: 5500, podeEditar: true },
    })
    expect(percentuais.meses(dono.casaId)).toEqual({ '2026-01': 6000, '2026-12': 5500 })
  })

  it('num mês passado, fixa o seguinte com o valor que ele tinha', async () => {
    await definir('2026-10', { percentualDono: 2500 })
    expect(percentuais.meses(dono.casaId)).toEqual({
      '2026-01': 6000,
      '2026-10': 2500,
      '2026-11': 6000,
    })
  })

  it('num mês passado, não troca o seguinte que já estava gravado', async () => {
    await percentuais.definir(dono, '2026-11', 8000)
    await definir('2026-10', { percentualDono: 2500 })
    expect(percentuais.meses(dono.casaId)).toMatchObject({ '2026-11': 8000 })
  })

  it('gera as contas fixas antes de travar a casa', async () => {
    await definir('2026-12', { percentualDono: 5500 })
    expect(passos).toEqual(['gera a casa 10 até 2026-12', 'trava a casa 10'])
  })

  it('não deixa a outra pessoa mudar, mesmo com dados inválidos', async () => {
    for (const corpo of [{ percentualDono: 5000 }, {}]) {
      expect(await definir('2026-12', corpo, outra)).toStrictEqual({
        status: 403,
        body: { erro: 'Somente o dono da casa pode mudar o percentual' },
      })
    }
    expect(passos).toEqual([])
    expect(percentuais.meses(dono.casaId)).toEqual({ '2026-01': 6000 })
  })

  it('recusa um mês inválido', async () => {
    expect(await definir('2026-13', { percentualDono: 5000 })).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM', campos: ['mes'] },
    })
    expect(passos).toEqual([])
  })

  it.each([
    [{ percentualDono: 10001 }, 'percentualDono'],
    [{ percentualDono: 50.5 }, 'percentualDono'],
    [{ percentualDono: 5000, casaId: 99 }, ''],
    [undefined, ''],
  ])('recusa o corpo %j', async (corpo, campo) => {
    expect(await definir('2026-12', corpo)).toStrictEqual({
      status: 400,
      body: { erro: 'Confira o percentual', campos: [campo] },
    })
    expect(passos).toEqual([])
  })
})
