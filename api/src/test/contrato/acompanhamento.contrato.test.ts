import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  entrarTodos,
  erro,
  limparDados,
  novoApp,
  pedir,
  PESSOAS,
  prepararBancoDeTeste,
  recriarCasa,
  respostaJson,
  retrato,
  type App,
  type Banco,
  type Quem,
} from '../apoio/contrato'

let banco: Banco
let app: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  await limparDados(banco)
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

afterAll(async () => {
  await banco?.$disconnect()
})

const vazio = (mes: string) => ({ mes, previsao: false, vazio: true, minhaParte: 0, sobra: null, salarioDeMes: null })

describe('GET /api/acompanhamento', () => {
  it('sem login', async () => {
    const resposta = await request(app).get('/api/acompanhamento?mes=2026-12')
    expect(resposta.status).toBe(401)
  })

  it.each(PESSOAS)('%s: mês inválido', async (quem) => {
    const resposta = await pedir(app, 'get', '/api/acompanhamento', cookies[quem])
    expect(retrato(resposta)).toEqual(erro(400, 'Informe o mês no formato AAAA-MM'))
  })

  it.each(PESSOAS)('%s: sem nada lançado', async (quem) => {
    const resposta = await pedir(app, 'get', '/api/acompanhamento?mes=2026-12', cookies[quem])
    expect(retrato(resposta)).toEqual(
      respostaJson(200, {
        mes: '2026-12',
        eu: quem,
        meses: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map(vazio),
        origem: { contasFixas: 0, cartao: 0, outros: 0 },
        parcelas: ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].map(
          (mes) => ({ mes, total: 0 }),
        ),
        categorias: [],
      }),
    )
  })
})
