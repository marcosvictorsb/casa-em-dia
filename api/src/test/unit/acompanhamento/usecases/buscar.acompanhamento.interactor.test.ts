import { beforeEach, describe, expect, it } from 'vitest'
import { BuscarAcompanhamentoInteractor } from '@domains/acompanhamento/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import {
  RendaRepositoryMock,
  ReservaRepositoryMock,
} from '../../privados/mocks/privados.repository.mock'
import { GeracaoMock } from '../../resumo/mocks/resumo.mock'

let rendas: RendaRepositoryMock
let reservas: ReservaRepositoryMock
let geracao: GeracaoMock
let interactor: BuscarAcompanhamentoInteractor

beforeEach(() => {
  rendas = new RendaRepositoryMock()
  reservas = new ReservaRepositoryMock()
  geracao = new GeracaoMock()
  interactor = new BuscarAcompanhamentoInteractor({
    percentuais: new PercentualRepositoryMock(),
    // Nenhum lançamento em mês nenhum
    lancamentos: { doMes: async () => [] },
    rendas,
    reservas,
    gerarLancamentos: geracao,
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
})

const meses = async (usuario = dono, mes = '2026-12') => {
  const resposta = await interactor.execute({ usuario, mes })
  return (resposta.body as { meses: Record<string, unknown>[] }).meses
}

describe('buscar acompanhamento', () => {
  it('mês com salário ou reserva não é vazio, mesmo sem lançamento', async () => {
    await rendas.salvar(dono, '2026-11', 5000)
    await reservas.criar(dono, { mes: '2026-12', descricao: 'Poupança', valorCentavos: 100 })
    const [novembro, dezembro] = (await meses()).slice(-2)
    expect(novembro).toMatchObject({ vazio: false, sobra: 5000, salarioDeMes: null })
    expect(dezembro).toMatchObject({ vazio: false, sobra: 4900, salarioDeMes: '2026-11' })
    // Nada disso é da outra pessoa
    expect((await meses(outra)).every((mes) => mes.vazio && mes.sobra === null)).toBe(true)
  })

  it('o salário de outro mês não tira o mês do vazio', async () => {
    await rendas.salvar(dono, '2026-11', 5000)
    expect((await meses()).at(-1)).toMatchObject({ vazio: true, sobra: null, salarioDeMes: null })
  })

  it('só gera as contas fixas quando algum mês já chegou', async () => {
    await meses(dono, '2027-08')
    expect(geracao.chamadas).toEqual([])
    await meses()
    expect(geracao.chamadas).toEqual([{ casaId: dono.casaId, mesAtual: '2026-12' }])
  })

  it('recusa mês inválido', async () => {
    expect((await interactor.execute({ usuario: dono, mes: '2026-13' })).status).toBe(400)
  })
})
