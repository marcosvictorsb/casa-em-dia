import { beforeEach, describe, expect, it } from 'vitest'
import { AtivarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { ContaFixaRepositoryMock } from '../mocks/conta.fixa.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let contas: ContaFixaRepositoryMock
let percentuais: PercentualRepositoryMock
let interactor: AtivarContaFixaInteractor
/** As gerações pedidas, com o que a conta tinha na hora. */
let geracoes: object[]

beforeEach(() => {
  contas = new ContaFixaRepositoryMock()
  percentuais = new PercentualRepositoryMock()
  geracoes = []
  interactor = new AtivarContaFixaInteractor({
    contas,
    percentuais,
    gerarLancamentos: {
      execute: async (pedido) => {
        geracoes.push({ ...pedido, valor: contas.contas[0]?.valorCentavos })
      },
    },
    transacao: { executar: (bloco) => bloco({ geracao: contas }) },
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
})

const ativar = (ativa: unknown, usuario = dono) =>
  interactor.execute({ usuario, id: '1', corpo: { ativa } })

describe('ativar conta fixa', () => {
  it('ao desativar, gera antes o que venceu', async () => {
    contas.guardar()
    expect(await ativar(false)).toMatchObject({ status: 200, body: { ativa: false } })
    expect(geracoes).toMatchObject([{ contaId: 1 }])
  })

  it('ao reativar, pula os meses passados sem fixar o percentual', async () => {
    const conta = contas.guardar({ ativa: false, mesInicio: '2026-10' })
    expect(await ativar(true)).toMatchObject({ status: 200, body: { ativa: true } })
    expect(conta.meses).toEqual([{ mes: '2026-10' }, { mes: '2026-11' }])
    expect(percentuais.meses(dono.casaId)).toEqual({})
    expect(geracoes).toEqual([])
  })

  it('não muda nada com outra pessoa ou dado inválido', async () => {
    const conta = contas.guardar()
    expect((await ativar(false, outra)).status).toBe(403)
    expect(await ativar('não')).toMatchObject({ status: 400, body: { campos: ['ativa'] } })
    expect(conta.ativa).toBe(true)
  })
})
