import { beforeEach, describe, expect, it } from 'vitest'
import { RegistrarPagamentoInteractor } from '@domains/resumo/usecases'
import { Presenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import {
  gasto,
  GeracaoMock,
  LancamentosDoMesMock,
  PagamentoRepositoryMock,
} from '../mocks/resumo.mock'

let pagamentos: PagamentoRepositoryMock
let geracao: GeracaoMock
let travadas: number[]
let interactor: RegistrarPagamentoInteractor

beforeEach(() => {
  pagamentos = new PagamentoRepositoryMock()
  geracao = new GeracaoMock()
  travadas = []
  const lancamentos = new LancamentosDoMesMock()
  lancamentos.lista = [gasto()]
  const repositorios = { percentuais: new PercentualRepositoryMock(), lancamentos, pagamentos }
  interactor = new RegistrarPagamentoInteractor({
    transacao: {
      executar: (casaId, bloco) => {
        travadas.push(casaId)
        return bloco(repositorios)
      },
    },
    gerarLancamentos: geracao,
    presenter: new Presenter(),
    // Dia 31 em São Paulo, já 1º de janeiro em UTC
    agora: () => new Date('2027-01-01T01:00:00Z'),
  })
})

const registrar = (mudancas: object = {}, usuario: UsuarioLogado = dono) =>
  interactor.execute({
    usuario,
    corpo: { mes: '2026-12', valor: 300, faltaVista: 300, ...mudancas },
  })

describe('registrar pagamento', () => {
  it('quem recebe registra o que a outra pessoa pagou, com a casa travada', async () => {
    expect(await registrar()).toEqual({ status: 201, body: { id: 1 } })
    expect(pagamentos.gravados).toMatchObject([
      { deId: outra.id, valorCentavos: 300, pagoEm: new Date('2026-12-31') },
    ])
    expect(travadas).toEqual([dono.casaId])
    expect(geracao.chamadas).toEqual([{ casaId: dono.casaId, mesAtual: '2026-12' }])
  })

  it('quem paga não registra', async () => {
    expect(await registrar({}, outra)).toStrictEqual({
      status: 403,
      body: { erro: 'Somente quem recebe pode marcar como pago' },
    })
    expect(pagamentos.gravados).toEqual([])
  })

  it('recusa se o que falta mudou, se passa do que falta e se já está quitado', async () => {
    expect(await registrar({ faltaVista: 200 })).toMatchObject({ status: 409 })
    expect(await registrar({ valor: 301 })).toMatchObject({
      status: 400,
      body: { campos: ['valor'] },
    })
    expect(pagamentos.gravados).toEqual([])
    await registrar()
    expect(await registrar()).toStrictEqual({
      status: 409,
      body: { erro: 'Não há nada a pagar neste mês' },
    })
    expect(pagamentos.gravados).toHaveLength(1)
  })

  it.each([
    [{ mes: '2027-01' }, 409, 'mes'],
    [{ data: '2027-01-01' }, 400, 'data'],
    [{ valor: 1.5 }, 400, 'valor'],
    [{ faltaVista: 0 }, 400, 'faltaVista'],
  ])('recusa %j sem gravar nada', async (mudancas, status, campo) => {
    expect(await registrar(mudancas)).toMatchObject({ status, body: { campos: [campo] } })
    expect(travadas).toEqual([])
    expect(geracao.chamadas).toEqual([])
  })
})
