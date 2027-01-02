// O que cada pessoa vê quando fica com 0% de um gasto, e a ordem da lista.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  entrarTodos,
  limparDados,
  novoApp,
  pedir,
  prepararBancoDeTeste,
  recriarCasa,
  respostaJson,
  retrato,
  type App,
  type Banco,
  type Metodo,
  type Quem,
} from '../apoio/contrato'

let banco: Banco
let app: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

beforeEach(() => limparDados(banco))

afterAll(async () => {
  await banco?.$disconnect()
})

const chamar = async (quem: Quem, metodo: Metodo, caminho: string, corpo?: object) =>
  retrato(await pedir(app, metodo, caminho, cookies[quem], corpo))

async function criar(quem: Quem, caminho: string, corpo: object) {
  const resposta = await chamar(quem, 'post', caminho, corpo)
  expect(resposta.status).toBe(201)
  return (resposta.corpo as { id: number }).id
}

const gasto = (pagoPor: Quem, mudancas: object = {}) => ({
  data: '2026-12-10',
  descricao: 'Mercado',
  categoria: 'Supermercado',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor,
  divisao: { tipo: 'proporcional' },
  ...mudancas,
})

const conta = (pagoPor: Quem, mudancas: object = {}) => ({
  descricao: 'Internet',
  categoria: 'Contas',
  formaPagamento: 'debito',
  valor: 500,
  pagoPor,
  divisao: { tipo: 'proporcional' },
  diaVencimento: 10,
  mesInicio: '2027-01',
  ...mudancas,
})

const lancamentosDe = async (quem: Quem, mes: string) =>
  await chamar(quem, 'get', `/api/lancamentos?mes=${mes}`)

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('%s não vê o gasto em que não tem parte, pago por %s', (semParte, pagador) => {
  // Percentual do dono que deixa `semParte` com 0%
  const percentualDono = semParte === 'dono' ? 0 : 10000
  const personalizado = (valor: number) => ({
    tipo: 'personalizado',
    parteDono: semParte === 'dono' ? 0 : valor,
    parteOutra: semParte === 'outra' ? 0 : valor,
  })

  /** Lançamentos, contas fixas e resumo dos dois, com ou sem os gastos. */
  async function conferir(proporcional: boolean) {
    const divisao = (valor: number) =>
      proporcional ? { tipo: 'proporcional' } : personalizado(valor)
    const percentual = proporcional ? percentualDono : 6000
    await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: percentual })
    const id = await criar(pagador, '/api/lancamentos', gasto(pagador, { divisao: divisao(1000) }))
    const idDaConta = await criar(
      pagador,
      '/api/contas-fixas',
      conta(pagador, { divisao: divisao(500) }),
    )

    for (const quem of [semParte, pagador]) {
      const ve = quem === pagador
      const parte = (valor: number) => (ve ? valor : 0)
      const lido = {
        id,
        ...gasto(pagador, { divisao: divisao(1000) }),
        mes: '2026-12',
        contaFixa: false,
        previsto: false,
        podeEditar: ve,
        parcela: null,
        podeVirarContaFixa: ve,
      }
      expect(await lancamentosDe(quem, '2026-12')).toStrictEqual(
        respostaJson(200, {
          mes: '2026-12',
          percentualDono: percentual,
          previsao: false,
          lancamentos: ve ? [lido] : [],
        }),
      )
      expect(await lancamentosDe(quem, '2027-01')).toStrictEqual(
        respostaJson(200, {
          mes: '2027-01',
          percentualDono: percentual,
          previsao: true,
          lancamentos: ve
            ? [
                {
                  id: `previsto-${idDaConta}`,
                  data: '2027-01-10',
                  mes: '2027-01',
                  descricao: 'Internet',
                  categoria: 'Contas',
                  formaPagamento: 'debito',
                  valor: 500,
                  pagoPor: pagador,
                  divisao: divisao(500),
                  contaFixa: true,
                  previsto: true,
                  podeEditar: false,
                  parcela: null,
                  podeVirarContaFixa: false,
                },
              ]
            : [],
        }),
      )
      expect(await chamar(quem, 'get', '/api/contas-fixas')).toStrictEqual(
        respostaJson(200, {
          mes: '2026-12',
          percentualDono: percentual,
          totais: { valor: 0, minhaParte: 0 },
          contas: ve
            ? [
                {
                  id: idDaConta,
                  ...conta(pagador, { divisao: divisao(500) }),
                  ativa: true,
                  podeEditar: true,
                  minhaParte: parte(500),
                },
              ]
            : [],
        }),
      )
      for (const [mes, valor] of [
        ['2026-12', 1000],
        ['2027-01', 500],
      ] as const) {
        expect(await chamar(quem, 'get', `/api/resumo?mes=${mes}`)).toStrictEqual(
          respostaJson(200, {
            mes,
            eu: quem,
            percentualDono: percentual,
            minhaParte: parte(valor),
            salario: null,
            salarioDeMes: null,
            reservas: [],
            totalReservas: 0,
            sobra: null,
            previsao: mes === '2027-01',
            // Gasto em que quem não pagou não tem parte fica fora do acerto, para os dois
            acerto: {
              de: null,
              para: null,
              valor: 0,
              parteOutraNoQueDonoPagou: 0,
              parteDonoNoQueOutraPagou: 0,
              itens: [],
            },
            pagamentos: [],
            saldo: { de: null, para: null, falta: 0, quitado: true },
            podeMarcarComoPago: false,
          }),
        )
      }
    }
  }

  it('proporcional com 0%', () => conferir(true))
  it('personalizado com parte 0', () => conferir(false))
})

describe('ordem de GET /api/lancamentos', () => {
  const nomes = async (quem: Quem, mes: string) =>
    ((await lancamentosDe(quem, mes)).corpo as { lancamentos: { descricao: string }[] }).lancamentos
      .map((lancamento) => lancamento.descricao)

  it.each(['dono', 'outra'] as const)(
    'por data; no mesmo dia, gravados por criação e depois previstos por conta: %s',
    async (quem) => {
      // Nomes em ordem contrária à esperada, para não passar por ordem alfabética
      const meio = { tipo: 'meio' }
      for (const [descricao, dia] of [
        ['F tarde', '20'],
        ['E primeiro do dia 10', '10'],
        ['D segundo do dia 10', '10'],
        ['A cedo', '05'],
      ] as const) {
        const data = `2027-01-${dia}`
        await criar('dono', '/api/lancamentos', gasto('dono', { data, descricao, divisao: meio }))
      }
      for (const [descricao, diaVencimento] of [
        ['C prevista 1', 10],
        ['B prevista 2', 10],
        ['G prevista cedo', 2],
      ] as const) {
        await criar(
          'outra',
          '/api/contas-fixas',
          conta('outra', { descricao, diaVencimento, divisao: meio }),
        )
      }
      expect(await nomes(quem, '2027-01')).toStrictEqual([
        'G prevista cedo',
        'A cedo',
        'E primeiro do dia 10',
        'D segundo do dia 10',
        'C prevista 1',
        'B prevista 2',
        'F tarde',
      ])
    },
  )
})
