import { beforeEach, describe, expect, it } from 'vitest'
import { DesfazerPagamentoInteractor } from '@domains/resumo/usecases'
import { Presenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PagamentoRepositoryMock } from '../mocks/resumo.mock'

let pagamentos: PagamentoRepositoryMock
let interactor: DesfazerPagamentoInteractor

beforeEach(async () => {
  pagamentos = new PagamentoRepositoryMock()
  interactor = new DesfazerPagamentoInteractor({ pagamentos, presenter: new Presenter() })
  await pagamentos.registrarRecebido(dono, {
    mes: '2026-12',
    valorCentavos: 300,
    pagoEm: new Date('2026-12-10'),
  })
})

const desfazer = (usuario: UsuarioLogado, id: unknown = '1') => interactor.execute({ usuario, id })

describe('desfazer pagamento', () => {
  it('quem registrou desfaz', async () => {
    expect(await desfazer(dono)).toStrictEqual({ status: 204 })
    expect(pagamentos.gravados).toEqual([])
  })

  it('quem passou o dinheiro não desfaz', async () => {
    expect(await desfazer(outra)).toStrictEqual({
      status: 403,
      body: { erro: 'Somente quem registrou pode desfazer o pagamento' },
    })
    expect(pagamentos.gravados).toHaveLength(1)
  })

  it.each(['2', '0', '1.5', 'abc', '2147483648'])('responde 404 para o id %s', async (id) => {
    expect(await desfazer(dono, id)).toStrictEqual({
      status: 404,
      body: { erro: 'Pagamento não encontrado' },
    })
  })

  it('não alcança o pagamento de outra casa', async () => {
    expect(await desfazer({ ...dono, id: 3, casaId: 99 })).toMatchObject({ status: 404 })
    expect(pagamentos.gravados).toHaveLength(1)
  })
})
