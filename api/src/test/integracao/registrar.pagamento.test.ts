// Dois pedidos de "marcar como pago" ao mesmo tempo, com a casa travada de verdade.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  entrarTodos,
  limparDados,
  novoApp,
  pedir,
  prepararBancoDeTeste,
  recriarCasa,
  type App,
  type Banco,
  type Quem,
} from '../apoio/contrato'

const MES = '2026-12'

let banco: Banco
let app: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

afterAll(async () => {
  await banco?.$disconnect()
})

// Um gasto de R$ 100,00 do dono, dividido 70/30: a outra pessoa deve R$ 30,00
beforeEach(async () => {
  await limparDados(banco)
  const resposta = await pedir(app, 'post', '/api/lancamentos', cookies.dono, {
    data: `${MES}-10`,
    descricao: 'Mercado',
    categoria: 'Supermercado',
    formaPagamento: 'pix',
    valor: 10000,
    pagoPor: 'dono',
    divisao: { tipo: 'proporcional' },
  })
  expect(resposta.status).toBe(201)
})

const pagar = (quem: Quem, valor: number) =>
  pedir(app, 'post', '/api/acerto/pagamentos', cookies[quem], {
    mes: MES,
    valor,
    faltaVista: 3000,
  })

describe('dois pagamentos do acerto simultâneos', () => {
  it.each([
    ['parciais', 1000, 'O acerto mudou. Confira o valor e tente de novo'],
    ['do valor todo', 3000, 'Não há nada a pagar neste mês'],
  ])('%s: grava um e recusa o outro', async (_nome, valor, motivo) => {
    const respostas = await Promise.all([pagar('dono', valor), pagar('dono', valor)])

    const [gravado, recusado] = respostas.sort((a, b) => a.status - b.status)
    expect(gravado!.status).toBe(201)
    expect(recusado!.status).toBe(409)
    expect(recusado!.body).toEqual({ erro: motivo })
    expect(await banco.pagamentoAcerto.findMany({ select: { valorCentavos: true } })).toEqual([
      { valorCentavos: valor },
    ])
  })

  it('quem deve não registra, mesmo junto com quem recebe', async () => {
    const [recebe, deve] = await Promise.all([pagar('dono', 1000), pagar('outra', 1000)])

    expect(recebe.status).toBe(201)
    expect(deve.status).toBe(403)
    expect(await banco.pagamentoAcerto.count()).toBe(1)
  })
})
