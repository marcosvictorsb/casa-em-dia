import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bancoCom,
  entrarTodos,
  erro,
  limparDados,
  novoApp,
  pedir,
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
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

beforeEach(() => limparDados(banco))

afterAll(async () => {
  await banco?.$disconnect()
})

// Fatura fictícia
const CABECALHO = '"Data","Lançamento","Categoria","Tipo","Valor"'
const fatura = (...linhas: string[]) => [CABECALHO, ...linhas].join('\n')
const linha = (loja: string, valor: string, tipo = 'Compra à vista') =>
  `"15/12/2026","${loja}","SUPERMERCADO","${tipo}","${valor}"`
const TEXTO = fatura(
  linha('MERCADO FICTICIO', 'R$ 100,00'),
  linha('LOJA INVENTADA', 'R$ 10,00', 'Parcela 2/10'),
  linha('ITEM ZERADO', 'R$ 0,00'),
)

const chamar = async (quem: Quem, caminho: string, corpo?: object, em = app) =>
  retrato(await pedir(em, 'post', caminho, cookies[quem], corpo))
const previa = (quem: Quem, texto = TEXTO) =>
  chamar(quem, '/api/importacoes/previa', { mes: '2026-12', texto })
const confirmar = (quem: Quem, itens: object[], texto = TEXTO, em = app) =>
  chamar(quem, '/api/importacoes', { mes: '2026-12', texto, itens }, em)

const chaves = async (quem: Quem) =>
  ((await previa(quem)).corpo as { itens: { chave: string }[] }).itens.map((item) => item.chave)
const incluir = async (quem: Quem, extra: object = {}) =>
  (await chaves(quem)).map((chave) => ({ chave, incluir: true, ...extra }))

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('importação: %s', (eu, ela) => {
  const soMeu = { tipo: eu === 'dono' ? 'soDono' : 'soOutra' }
  const soDela = { tipo: ela === 'dono' ? 'soDono' : 'soOutra' }

  const lida = (jaImportado: boolean, divisoes: object[] = [soMeu, soMeu]) =>
    respostaJson(200, {
      mes: '2026-12',
      percentualDono: 7000,
      ignorados: 1,
      itens: [
        ['MERCADO FICTICIO', 10000, null],
        ['LOJA INVENTADA', 1000, { numero: 2, total: 10 }],
      ].map(([descricao, valor, parcela], i) => ({
        chave: expect.stringMatching(/^[0-9a-f]{64}$/),
        data: '2026-12-15',
        descricao,
        categoria: 'Supermercado',
        parcela,
        valor,
        divisao: divisoes[i],
        jaImportado,
        parcelaPrevista: null,
      })),
    })

  it('prévia, confirmação e reimportação', async () => {
    expect(await previa(eu)).toStrictEqual(lida(false))
    expect(await banco.lancamento.count()).toBe(0)
    const itens = await incluir(eu)
    expect(await confirmar(eu, itens)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 2, jaImportados: 0 }),
    )
    expect(await confirmar(eu, itens)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 0, jaImportados: 2 }),
    )
    expect(await previa(eu)).toStrictEqual(lida(true))
    expect(await banco.lancamento.count()).toBe(2)
    // O outro não sabe o que já foi importado
    const dela = (await previa(ela)).corpo as { itens: { jaImportado: boolean }[] }
    expect(dela.itens.map((item) => item.jaImportado)).toStrictEqual([false, false])
  })

  it('GET /api/lancamentos devolve o que foi importado', async () => {
    await confirmar(eu, await incluir(eu))
    const item = (descricao: string, valor: number, parcela: object | null = null) => ({
      id: expect.any(Number),
      data: '2026-12-15',
      mes: '2026-12',
      descricao,
      categoria: 'Supermercado',
      formaPagamento: 'cartao',
      valor,
      pagoPor: eu,
      divisao: soMeu,
      contaFixa: false,
      previsto: false,
      parcela,
      podeEditar: true,
      podeVirarContaFixa: false,
    })
    const lidos = async (quem: Quem) =>
      retrato(await pedir(app, 'get', '/api/lancamentos?mes=2026-12', cookies[quem]))
    const corpo = (lancamentos: object[]) =>
      respostaJson(200, { mes: '2026-12', percentualDono: 7000, previsao: false, lancamentos })
    expect(await lidos(eu)).toStrictEqual(
      corpo([
        item('MERCADO FICTICIO', 10000),
        item('LOJA INVENTADA', 1000, { numero: 2, total: 10 }),
      ]),
    )
    expect(await lidos(ela)).toStrictEqual(corpo([]))
  })

  it('itens não incluídos ficam de fora', async () => {
    const itens = (await chaves(eu)).map((chave) => ({ chave, incluir: false }))
    expect(await confirmar(eu, itens)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 0, jaImportados: 0 }),
    )
    expect(await banco.percentual.count()).toBe(0)
  })

  it('sugere a divisão usada antes na mesma loja, só no que a pessoa pode ver', async () => {
    await confirmar(eu, await incluir(eu, { divisao: { tipo: 'meio' } }))
    const doOutro = (await previa(ela)).corpo as { itens: { divisao: object }[] }
    expect(doOutro.itens.map((item) => item.divisao)).toStrictEqual([
      { tipo: 'meio' },
      { tipo: 'meio' },
    ])
    await limparDados(banco)
    await confirmar(eu, await incluir(eu))
    const semHistorico = (await previa(ela)).corpo as { itens: { divisao: object }[] }
    expect(semHistorico.itens.map((item) => item.divisao)).toStrictEqual([soDela, soDela])
  })

  it('a descrição é cortada em 200 caracteres', async () => {
    const resposta = await previa(eu, fatura(linha('A'.repeat(250), 'R$ 1,00')))
    const { itens } = resposta.corpo as { itens: { descricao: string }[] }
    expect(itens[0]!.descricao).toBe('A'.repeat(200))
  })

  it('dados inválidos', async () => {
    expect(await chamar(eu, '/api/importacoes/previa', {})).toStrictEqual(
      erro(400, 'Confira o mês e o arquivo', ['mes', 'texto']),
    )
    expect(await previa(eu, 'a'.repeat(500_001))).toStrictEqual(
      erro(400, 'Confira o mês e o arquivo', ['texto']),
    )
    expect(await chamar(eu, '/api/importacoes', {})).toStrictEqual(
      erro(400, 'Confira os dados da importação', ['mes', 'texto', 'itens']),
    )
    expect(
      await confirmar(eu, [{ chave: 1, incluir: 'sim', divisao: { tipo: 'x' } }]),
    ).toStrictEqual(
      erro(400, 'Confira os dados da importação', [
        'itens.0.chave',
        'itens.0.incluir',
        'itens.0.divisao.tipo',
      ]),
    )
  })

  it.each([
    ['', 'O arquivo está vazio'],
    ['a,b', 'Cabeçalho inválido. Esperado: Data, Lançamento, Categoria, Tipo, Valor'],
    [CABECALHO, 'A fatura não tem nenhum item'],
    [fatura(linha('LOJA', 'dez')), 'Linha 2: valor inválido (use o formato R$ 1.234,56)'],
    [fatura(linha('LOJA', 'R$ 30.000.000,00')), 'A fatura tem um valor alto demais'],
  ])('arquivo ruim %#', async (texto, mensagem) => {
    const recusado = erro(400, mensagem, ['texto'])
    expect(await previa(eu, texto)).toStrictEqual(recusado)
    expect(await confirmar(eu, [], texto)).toStrictEqual(recusado)
  })

  it('revisão que não confere e divisão impossível', async () => {
    const [chave] = await chaves(eu)
    const naoConfere = erro(
      400,
      'A revisão não confere com o arquivo. Envie o arquivo de novo',
      ['itens'],
    )
    expect(await confirmar(eu, [{ chave: 'x', incluir: true }])).toStrictEqual(naoConfere)
    expect(
      await confirmar(eu, [
        { chave, incluir: true },
        { chave, incluir: false },
      ]),
    ).toStrictEqual(naoConfere)
    const divisao = { tipo: 'personalizado', parteDono: 1, parteOutra: 1 }
    expect(await confirmar(eu, [{ chave, incluir: true, divisao }])).toStrictEqual(
      erro(400, 'MERCADO FICTICIO: As partes personalizadas devem somar o total', ['itens']),
    )
    expect(await banco.lancamento.count()).toBe(0)
  })

  it('falha ao gravar é 500, e o log não leva o conteúdo da fatura', async () => {
    const itens = await incluir(eu)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebrado = novoApp(
      bancoCom(banco, 'lancamento', () =>
        Promise.reject(new Error('MERCADO FICTICIO 10000')),
      ),
    )
    expect(await confirmar(eu, itens, TEXTO, quebrado)).toStrictEqual(erro(500, 'Erro interno'))
    expect(log.mock.calls).toStrictEqual([['Falha na importação (Error)']])
    expect(await banco.percentual.count()).toBe(0)
    log.mockRestore()
  })
})
