import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TornarContaFixaInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import {
  LancamentoRepositoryMock,
  PercentualForaDeTransacaoMock,
} from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock
const criar = vi.fn()
const registrarMeses = vi.fn()

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
  criar.mockReset().mockImplementation(async (_usuario, dados) => ({
    ...dados,
    id: 7,
    ativa: true,
    pagoPor: { papel: dono.papel },
  }))
  registrarMeses.mockReset()
})

const corpo = {
  descricao: 'Internet',
  categoria: 'Contas',
  formaPagamento: 'pix',
  valor: 500,
  divisao: { tipo: 'meio' },
  diaVencimento: 10,
}

const tornar = (id: unknown, usuario = dono) => {
  const repositorios = {
    lancamentos,
    percentuais: new PercentualForaDeTransacaoMock(),
    // Só o que o caso de uso usa
    contas: { criar, idDoPagador: async () => dono.id } as never,
    geracao: { registrarMeses } as never,
  }
  return new TornarContaFixaInteractor({
    transacao: { executar: (bloco) => bloco(repositorios) },
    presenter: new Presenter(),
    agora: () => new Date('2026-12-15T12:00:00Z'),
  }).execute({ usuario, id, corpo: { ...corpo, pagoPor: 'outra', mesInicio: '2020-01' } })
}

describe('tornar conta fixa', () => {
  it('cria com o pagador e o mês do lançamento, registra o mês e vincula', async () => {
    const { id } = lancamentos.guardar({ mes: '2026-10' })
    expect(await tornar(String(id))).toMatchObject({
      status: 201,
      body: { id: 7, pagoPor: 'dono', mesInicio: '2026-10' },
    })
    expect(registrarMeses).toHaveBeenCalledWith(dono, 7, ['2026-10'])
    expect(lancamentos.lancamentos[0]!.contaFixaId).toBe(7)
  })

  it.each([
    ['id inválido', 'abc', dono, 404],
    ['quem não pagou', 1, outra, 403],
  ] as const)('recusa %s sem gravar', async (_caso, id, usuario, status) => {
    lancamentos.guardar()
    expect(await tornar(id, usuario)).toMatchObject({ status })
    expect(criar).not.toHaveBeenCalled()
  })

  it.each([
    [{ valorCentavos: -100 }, 409],
    [{ mes: '2024-11' }, 400],
  ])('recusa %j sem gravar', async (mudancas, status) => {
    const { id } = lancamentos.guardar(mudancas)
    expect(await tornar(id)).toMatchObject({ status })
    expect(criar).not.toHaveBeenCalled()
  })
})
