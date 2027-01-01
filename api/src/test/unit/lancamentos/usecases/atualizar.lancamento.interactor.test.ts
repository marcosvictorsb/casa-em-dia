import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AtualizarLancamentoInteractor } from '@domains/lancamentos/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import {
  corpo,
  LancamentoRepositoryMock,
  PercentualForaDeTransacaoMock,
} from '../mocks/lancamento.repository.mock'

let lancamentos: LancamentoRepositoryMock
let percentuais: PercentualForaDeTransacaoMock

beforeEach(() => {
  lancamentos = new LancamentoRepositoryMock()
  percentuais = new PercentualForaDeTransacaoMock()
})

const atualizar = (id: unknown, enviado: unknown = corpo({ valor: 5 }), usuario = dono) =>
  new AtualizarLancamentoInteractor({
    lancamentos,
    percentuais,
    presenter: new Presenter(),
  }).execute({ usuario, id, corpo: enviado })

describe('atualizar lançamento', () => {
  it('substitui o do pagador', async () => {
    lancamentos.guardar()
    expect(await atualizar('1')).toMatchObject({ status: 200, body: { valor: 5 } })
  })

  it('404 no invisível e no id inválido, 403 no visível do outro, antes do corpo', async () => {
    lancamentos.guardar({ divisao: 'SO_DONO' })
    lancamentos.guardar()
    for (const id of ['1', 'abc', 'previsto-1', '0']) {
      expect(await atualizar(id, {}, outra)).toMatchObject({ status: 404 })
    }
    expect(await atualizar('2', {}, outra)).toMatchObject({ status: 403 })
    expect(percentuais.meses(dono.casaId)).toEqual({})
  })

  it('404 se o pagador mudar no meio do pedido', async () => {
    lancamentos.guardar()
    vi.spyOn(lancamentos, 'atualizarDoPagador').mockResolvedValueOnce(false)
    expect(await atualizar('1')).toMatchObject({ status: 404 })
  })
})
