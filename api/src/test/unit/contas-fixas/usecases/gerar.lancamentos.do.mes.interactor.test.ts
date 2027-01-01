import { beforeEach, describe, expect, it } from 'vitest'
import { GerarLancamentosDoMesInteractor } from '@domains/contas-fixas/usecases'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { ContaFixaRepositoryMock } from '../mocks/conta.fixa.repository.mock'
import { dono } from '../../../apoio/usuarios.mock'

let contas: ContaFixaRepositoryMock
let percentuais: PercentualRepositoryMock
let interactor: GerarLancamentosDoMesInteractor
/** Roda antes da trava, como um pedido ao mesmo tempo. */
let antesDaTrava: () => void

beforeEach(() => {
  contas = new ContaFixaRepositoryMock()
  percentuais = new PercentualRepositoryMock()
  antesDaTrava = () => {}
  interactor = new GerarLancamentosDoMesInteractor({
    contas,
    percentuais: Object.assign(percentuais, {
      fixarComRepeticao: percentuais.fixar.bind(percentuais),
    }),
    transacao: {
      executar: (bloco) => {
        antesDaTrava()
        return bloco({ contas })
      },
    },
  })
})

const gerar = (contaId?: number) =>
  interactor.execute({ casaId: dono.casaId, mesAtual: '2026-12', contaId })
const meses = () => contas.lancamentos.map(({ mes }) => mes)

describe('gerar os lançamentos do mês', () => {
  it('gera do início até o atual e fixa esses meses, uma vez só', async () => {
    contas.guardar({ mesInicio: '2026-10' })
    await gerar()
    await gerar()
    expect(meses()).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(Object.keys(percentuais.meses(dono.casaId))).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('não gera mês já resolvido, conta desativada nem conta futura', async () => {
    contas.guardar({ mesInicio: '2026-12', meses: [{ mes: '2026-12' }] })
    contas.guardar({ ativa: false })
    contas.guardar({ mesInicio: '2027-01' })
    await gerar()
    expect(meses()).toEqual([])
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })

  it('gera só a conta pedida', async () => {
    contas.guardar()
    const { id } = contas.guardar()
    await gerar(id)
    expect(contas.lancamentos).toEqual([{ contaId: id, mes: '2026-12' }])
  })

  it('não duplica o que outro pedido gerou antes da trava', async () => {
    const conta = contas.guardar({ mesInicio: '2026-11' })
    antesDaTrava = () => conta.meses.push({ mes: '2026-11' })
    await gerar()
    expect(meses()).toEqual(['2026-12'])
  })

  it('não gera a conta desativada antes da trava', async () => {
    const conta = contas.guardar()
    antesDaTrava = () => (conta.ativa = false)
    await gerar()
    expect(meses()).toEqual([])
  })
})
