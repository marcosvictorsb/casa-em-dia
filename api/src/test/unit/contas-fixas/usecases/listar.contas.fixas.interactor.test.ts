import { beforeEach, describe, expect, it } from 'vitest'
import { ListarContasFixasInteractor } from '@domains/contas-fixas/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { ContaFixaRepositoryMock } from '../mocks/conta.fixa.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let contas: ContaFixaRepositoryMock
let percentuais: PercentualRepositoryMock
let interactor: ListarContasFixasInteractor
/** As gerações pedidas, com o que a conta tinha na hora. */
let geracoes: object[]

beforeEach(() => {
  contas = new ContaFixaRepositoryMock()
  percentuais = new PercentualRepositoryMock()
  geracoes = []
  interactor = new ListarContasFixasInteractor({
    contas,
    percentuais,
    gerarLancamentos: {
      execute: async (pedido) => {
        geracoes.push({ ...pedido, valor: contas.contas[0]?.valorCentavos })
      },
    },
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
})

describe('listar contas fixas', () => {
  it('gera antes, soma só as do mês e não fixa o percentual', async () => {
    contas.guardar()
    contas.guardar({ ativa: false })
    contas.guardar({ mesInicio: '2027-01' })
    contas.guardar({ pagoPorId: outra.id, divisao: 'SO_OUTRA' })
    const resposta = await interactor.execute({ usuario: dono })
    expect(resposta.body).toMatchObject({
      mes: '2026-12',
      percentualDono: 7000,
      totais: { valor: 1000, minhaParte: 700 },
      contas: [{ id: 1 }, { id: 2 }, { id: 3 }],
    })
    expect(geracoes).toMatchObject([{ casaId: dono.casaId, mesAtual: '2026-12' }])
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })
})
