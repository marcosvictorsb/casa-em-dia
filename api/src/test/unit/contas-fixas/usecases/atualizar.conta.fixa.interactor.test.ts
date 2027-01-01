import { beforeEach, describe, expect, it } from 'vitest'
import { AtualizarContaFixaInteractor } from '@domains/contas-fixas/usecases'
import { Presenter } from '@protocols/presenter'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { ContaFixaRepositoryMock } from '../mocks/conta.fixa.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let contas: ContaFixaRepositoryMock
let percentuais: PercentualRepositoryMock
let interactor: AtualizarContaFixaInteractor
/** As gerações pedidas, com o que a conta tinha na hora. */
let geracoes: object[]

beforeEach(() => {
  contas = new ContaFixaRepositoryMock()
  percentuais = new PercentualRepositoryMock()
  geracoes = []
  interactor = new AtualizarContaFixaInteractor({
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

const corpo = (mudancas: object = {}) => ({
  descricao: 'Aluguel',
  categoria: 'Moradia',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  diaVencimento: 10,
  mesInicio: '2026-12',
  ...mudancas,
})

const atualizar = (id: unknown, mudancas?: object, usuario = dono) =>
  interactor.execute({ usuario, id, corpo: corpo(mudancas) })

describe('atualizar conta fixa', () => {
  it('gera o que venceu, com os valores antigos, antes de gravar', async () => {
    const conta = contas.guardar()
    expect(await atualizar('1', { valor: 5000 })).toMatchObject({
      status: 200,
      body: { valor: 5000 },
    })
    expect(geracoes).toEqual([
      { casaId: dono.casaId, mesAtual: '2026-12', contaId: conta.id, valor: 1000 },
    ])
  })

  it('responde 404 para a privada e 403 para a que o outro paga', async () => {
    contas.guardar({ divisao: 'SO_DONO' })
    contas.guardar()
    for (const id of ['1', '99', 'abc']) {
      expect((await atualizar(id, {}, outra)).status).toBe(404)
    }
    expect((await atualizar('2', {}, outra)).status).toBe(403)
    expect(geracoes).toEqual([])
  })

  it('mantém o início antigo já gravado, mas não recua mais', async () => {
    contas.guardar({ mesInicio: '2024-01' })
    expect((await atualizar('1', { mesInicio: '2024-01' })).status).toBe(200)
    expect((await atualizar('1', { mesInicio: '2023-12' })).status).toBe(400)
  })
})
