import { beforeEach, describe, expect, it } from 'vitest'
import { BuscarResumoInteractor } from '@domains/resumo/usecases'
import { Presenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import {
  RendaRepositoryMock,
  ReservaRepositoryMock,
} from '../../privados/mocks/privados.repository.mock'
import {
  gasto,
  GeracaoMock,
  LancamentosDoMesMock,
  PagamentoRepositoryMock,
} from '../mocks/resumo.mock'

let rendas: RendaRepositoryMock
let reservas: ReservaRepositoryMock
let lancamentos: LancamentosDoMesMock
let geracao: GeracaoMock
let interactor: BuscarResumoInteractor

beforeEach(async () => {
  rendas = new RendaRepositoryMock()
  reservas = new ReservaRepositoryMock()
  lancamentos = new LancamentosDoMesMock()
  lancamentos.lista = [gasto()]
  geracao = new GeracaoMock()
  interactor = new BuscarResumoInteractor({
    percentuais: new PercentualRepositoryMock(),
    lancamentos,
    pagamentos: new PagamentoRepositoryMock(),
    rendas,
    reservas,
    gerarLancamentos: geracao,
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  })
  await rendas.salvar(dono, '2026-12', 5000)
  await reservas.criar(dono, { mes: '2026-12', descricao: 'Do dono', valorCentavos: 100 })
  await rendas.salvar(outra, '2026-12', 2000)
})

const buscar = (usuario: UsuarioLogado, mes: unknown = '2026-12') =>
  interactor.execute({ usuario, mes })

describe('buscar resumo', () => {
  it('traz a cada um só o próprio salário, reservas e sobra', async () => {
    expect((await buscar(dono)).body).toMatchObject({
      eu: 'dono',
      minhaParte: 700,
      salario: 5000,
      totalReservas: 100,
      sobra: 4200,
      podeMarcarComoPago: true,
    })
    expect((await buscar(outra)).body).toMatchObject({
      eu: 'outra',
      minhaParte: 300,
      salario: 2000,
      reservas: [],
      totalReservas: 0,
      sobra: 1700,
      podeMarcarComoPago: false,
    })
  })

  it('sem salário no mês, não calcula a sobra', async () => {
    expect((await buscar(dono, '2026-11')).body).toMatchObject({ salario: null, sobra: null })
  })

  it('do mês atual em diante, usa o último salário informado de cada um', async () => {
    expect((await buscar(dono)).body).toMatchObject({ salario: 5000, salarioDeMes: null })
    expect((await buscar(dono, '2027-01')).body).toMatchObject({
      salario: 5000,
      salarioDeMes: '2026-12',
      sobra: expect.any(Number),
    })
    expect((await buscar(outra, '2027-01')).body).toMatchObject({ salario: 2000 })
  })

  it('no mês futuro é previsão e não gera lançamentos', async () => {
    expect((await buscar(dono, '2027-01')).body).toMatchObject({
      previsao: true,
      podeMarcarComoPago: false,
    })
    expect(geracao.chamadas).toEqual([])
  })

  it('no mês atual, gera antes as contas fixas da casa', async () => {
    await buscar(outra)
    expect(geracao.chamadas).toEqual([{ casaId: outra.casaId, mesAtual: '2026-12' }])
  })

  it.each(['2026-13', undefined, ['2026-12']])('recusa o mês %j', async (mes) => {
    expect(await buscar(dono, mes ?? null)).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
    expect(geracao.chamadas).toEqual([])
  })
})
