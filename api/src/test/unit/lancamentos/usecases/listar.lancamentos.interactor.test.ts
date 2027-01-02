import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ListarLancamentosInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import {
  LancamentoRepositoryMock,
  PercentualForaDeTransacaoMock,
} from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock
let percentuais: PercentualForaDeTransacaoMock
const gerar = vi.fn()

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
  percentuais = new PercentualForaDeTransacaoMock()
  gerar.mockClear()
})

const listar = (mes: unknown, usuario = dono) =>
  new ListarLancamentosInteractor({
    lancamentos,
    percentuais,
    gerarLancamentos: { execute: gerar },
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  }).execute({ usuario, mes })

const conta = {
  id: 7,
  pagoPorId: dono.id,
  pagoPor: { papel: dono.papel },
  descricao: 'Internet',
  categoria: 'Contas',
  formaPagamento: 'PIX' as const,
  valorCentavos: 500,
  divisao: 'MEIO' as const,
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  diaVencimento: 31,
}

describe('listar lançamentos', () => {
  it.each([undefined, '2026-13', ['2026-12']])('recusa o mês %j sem gerar', async (mes) => {
    expect(await listar(mes)).toEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
    expect(gerar).not.toHaveBeenCalled()
  })

  it('no mês atual gera antes e não prevê', async () => {
    lancamentos.contas = [conta]
    lancamentos.guardar()
    lancamentos.guardar({ divisao: 'SO_DONO' })
    expect(await listar('2026-12', outra)).toMatchObject({
      status: 200,
      body: {
        previsao: false,
        lancamentos: [{ id: 1, podeEditar: false, podeVirarContaFixa: false }],
      },
    })
    expect(gerar).toHaveBeenCalledWith({ casaId: dono.casaId, mesAtual: '2026-12' })
  })

  it('no mês futuro prevê, sem gerar nem fixar o percentual', async () => {
    lancamentos.contas = [conta]
    lancamentos.guardar({ mes: '2027-02', data: new Date('2027-02-28') })
    expect(await listar('2027-02')).toMatchObject({
      body: {
        previsao: true,
        lancamentos: [
          { id: 1, previsto: false },
          { id: 'previsto-7', data: '2027-02-28', previsto: true, podeEditar: false },
        ],
      },
    })
    expect(gerar).not.toHaveBeenCalled()
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })
})
