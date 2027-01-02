import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  entrarTodos,
  limparDados,
  novoApp,
  pedir,
  PESSOAS,
  prepararBancoDeTeste,
  recriarCasa,
  type App,
  type Banco,
  type Metodo,
  type Quem,
} from '../apoio/contrato'

// Dados fictícios. O mês atual dos testes é 2026-12.
const ATUAL = '2026-12'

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
  if (banco) await limparDados(banco)
  await banco?.$disconnect()
})

const chamar = async (
  quem: Quem,
  metodo: Metodo,
  caminho: string,
  status: number,
  corpo?: object,
) => {
  const resposta = await pedir(app, metodo, caminho, cookies[quem], corpo)
  expect(resposta.status).toBe(status)
  return resposta.body
}

const acompanhamento = (quem: Quem, mes = ATUAL) =>
  chamar(quem, 'get', `/api/acompanhamento?mes=${mes}`, 200)

const resumo = (quem: Quem, mes: string) => chamar(quem, 'get', `/api/resumo?mes=${mes}`, 200)

const gasto = (quem: Quem, mes: string, extra: object = {}) =>
  chamar(quem, 'post', '/api/lancamentos', 201, {
    data: `${mes}-05`,
    descricao: 'Mercado',
    categoria: 'Supermercado',
    formaPagamento: 'pix',
    valor: 10000,
    pagoPor: quem,
    divisao: { tipo: 'proporcional' },
    ...extra,
  })

const contaFixa = (extra: object = {}) =>
  chamar('dono', 'post', '/api/contas-fixas', 201, {
    descricao: 'Aluguel',
    categoria: 'Moradia',
    formaPagamento: 'pix',
    valor: 100000,
    pagoPor: 'dono',
    divisao: { tipo: 'proporcional' },
    diaVencimento: 10,
    mesInicio: '2026-10',
    ...extra,
  })

const salario = (quem: Quem, mes: string, valorCentavos: number) =>
  chamar(quem, 'put', `/api/rendas/${mes}`, 200, { valorCentavos })

/** Fatura fictícia de dezembro com a parcela 3 de 5, dividida. */
async function importarParcela(quem: Quem) {
  const texto = [
    '"Data","Lançamento","Categoria","Tipo","Valor"',
    '"10/10/2026","LOJA INVENTADA","COMPRAS","Parcela 3/5","R$ 100,01"',
  ].join('\n')
  const previa = await chamar(quem, 'post', '/api/importacoes/previa', 200, { mes: ATUAL, texto })
  const itens = previa.itens.map(({ chave }: { chave: string }) => ({
    chave,
    incluir: true,
    divisao: { tipo: 'proporcional' },
  }))
  await chamar(quem, 'post', '/api/importacoes', 201, { mes: ATUAL, texto, itens })
}

describe('acesso', () => {
  it('exige login', async () => {
    const resposta = await request(app).get(`/api/acompanhamento?mes=${ATUAL}`)
    expect(resposta.status).toBe(401)
  })

  it.each(PESSOAS)('%s: exige o mês válido', async (quem) => {
    for (const consulta of ['', '?mes=2026-13', '?mes=abc']) {
      await chamar(quem, 'get', `/api/acompanhamento${consulta}`, 400)
    }
  })
})

describe('comparação com o resumo', () => {
  it.each([ATUAL, '2027-03', '2026-10'])(
    'bate mês a mês para os dois, com %s escolhido',
    async (escolhido) => {
      await contaFixa()
      await chamar('dono', 'put', '/api/percentual/2026-08', 200, { percentualDono: 6000 })
      await salario('dono', '2026-08', 500000)
      await salario('dono', '2026-11', 600000)
      await salario('outra', '2026-09', 300000)
      await gasto('dono', '2026-09', { valor: 3333 })
      await gasto('outra', '2026-11', { divisao: { tipo: 'meio' } })
      await chamar('dono', 'post', '/api/reservas', 201, {
        mes: '2026-11',
        descricao: 'Poupança',
        valorCentavos: 5000,
      })
      await importarParcela('dono')

      for (const quem of PESSOAS) {
        const { meses, categorias, origem, parcelas } = await acompanhamento(quem, escolhido)
        expect(meses).toHaveLength(6)
        expect(meses.at(-1).mes).toBe(escolhido)
        for (const item of meses) {
          const doResumo = await resumo(quem, item.mes)
          expect(item.previsao).toBe(doResumo.previsao)
          expect(item.minhaParte).toBe(doResumo.minhaParte)
          expect(item.sobra).toBe(item.vazio ? null : doResumo.sobra)
        }
        const noResumo = (await resumo(quem, escolhido)).minhaParte
        expect(origem.contasFixas + origem.cartao + origem.outros).toBe(noResumo)
        const somaDe = (campo: 'atual' | 'anterior') =>
          categorias.reduce((soma: number, item: Record<string, number>) => soma + item[campo]!, 0)
        expect(somaDe('atual')).toBe(noResumo)
        const anterior = meses[4].mes
        expect(somaDe('anterior')).toBe((await resumo(quem, anterior)).minhaParte)
        expect(parcelas).toHaveLength(6)
      }
    },
  )
})

describe('meses', () => {
  it.each(PESSOAS)('%s: sem lançamento o mês é vazio e sem sobra', async (quem) => {
    // Fora dos seis meses: um salário do próprio mês o tiraria do vazio
    await salario(quem, '2026-06', 400000)
    const r = await acompanhamento(quem)

    expect(r).toMatchObject({
      mes: ATUAL,
      eu: quem,
      origem: { contasFixas: 0, cartao: 0, outros: 0 },
      categorias: [],
    })
    expect(r.meses.map((item: { mes: string }) => item.mes)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ])
    for (const item of r.meses) {
      expect(item).toMatchObject({ vazio: true, previsao: false, minhaParte: 0, sobra: null })
    }
    expect(r.parcelas.map((item: { total: number }) => item.total)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('não grava nada ao consultar só meses futuros', async () => {
    await contaFixa()
    await banco.lancamento.deleteMany()
    await banco.contaFixaMes.deleteMany()
    const percentuais = await banco.percentual.count()

    await acompanhamento('dono', '2027-08')

    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(percentuais)
  })

  it('separa a origem e compara as categorias', async () => {
    // Conta fixa paga no cartão continua sendo conta fixa
    await contaFixa({ formaPagamento: 'cartao', mesInicio: ATUAL })
    await gasto('dono', ATUAL, { formaPagamento: 'cartao', categoria: 'Compras' })
    await gasto('dono', ATUAL, { valor: 2000 })
    await gasto('dono', '2026-11', { categoria: 'Transporte', valor: 1000 })

    const r = await acompanhamento('outra')

    expect(r.origem).toEqual({ contasFixas: 30000, cartao: 3000, outros: 600 })
    expect(r.categorias).toEqual([
      { categoria: 'Moradia', atual: 30000, anterior: 0 },
      { categoria: 'Compras', atual: 3000, anterior: 0 },
      { categoria: 'Supermercado', atual: 600, anterior: 0 },
      { categoria: 'Transporte', atual: 0, anterior: 300 },
    ])
  })
})

describe('parcelas futuras', () => {
  it('mostra a minha parte nos seis meses depois do atual', async () => {
    await importarParcela('dono')
    await contaFixa()

    for (const [quem, parte] of [
      ['dono', 7001],
      ['outra', 3000],
    ] as const) {
      // Não dependem do mês escolhido, e a conta fixa não entra
      for (const mes of [ATUAL, '2026-02', '2027-05']) {
        const { parcelas } = await acompanhamento(quem, mes)
        expect(parcelas).toEqual([
          { mes: '2027-01', total: parte },
          { mes: '2027-02', total: parte },
          { mes: '2027-03', total: 0 },
          { mes: '2027-04', total: 0 },
          { mes: '2027-05', total: 0 },
          { mes: '2027-06', total: 0 },
        ])
      }
    }
  })
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('privacidade: %s', (eu, ela) => {
  it('não leva salário, sobra nem gasto só meu para a outra pessoa', async () => {
    const tipo = eu === 'dono' ? 'soDono' : 'soOutra'
    await salario(eu, ATUAL, 987654)
    await gasto(eu, ATUAL, {
      descricao: 'Segredo',
      categoria: 'Saúde',
      valor: 12345,
      divisao: { tipo },
    })
    // Um gasto dividido, para o mês dela não ser vazio
    await gasto(ela, ATUAL)

    const dela = await acompanhamento(ela)
    const parte = (await resumo(ela, ATUAL)).minhaParte
    expect(dela.meses.at(-1)).toMatchObject({ minhaParte: parte, sobra: null })
    expect(dela.origem.outros).toBe(parte)
    expect(dela.categorias).toEqual([{ categoria: 'Supermercado', atual: parte, anterior: 0 }])
    expect(JSON.stringify(dela)).not.toMatch(/987654|12345|Saúde/)

    const meu = await acompanhamento(eu)
    expect(meu.meses.at(-1).sobra).toBe((await resumo(eu, ATUAL)).sobra)
    expect(meu.meses.at(-1).sobra).not.toBeNull()
  })

  it('ignora id de usuário enviado pela tela', async () => {
    await salario(eu, ATUAL, 987654)
    await gasto(eu, ATUAL)
    const resposta = await chamar(
      ela,
      'get',
      `/api/acompanhamento?mes=${ATUAL}&usuarioId=1&eu=${eu}`,
      200,
    )
    expect(resposta.eu).toBe(ela)
    expect(resposta.meses.at(-1).sobra).toBeNull()
  })
})
