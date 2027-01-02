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
      contasDoMes: [],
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
        contaFixaSugerida: null,
      })),
    })

  it('prévia, confirmação e reimportação', async () => {
    expect(await previa(eu)).toStrictEqual(lida(false))
    expect(await banco.lancamento.count()).toBe(0)
    const itens = await incluir(eu)
    expect(await confirmar(eu, itens)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 2, jaImportados: 0, vinculados: 0 }),
    )
    expect(await confirmar(eu, itens)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 0, jaImportados: 2, vinculados: 0 }),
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
      respostaJson(201, { mes: '2026-12', importados: 0, jaImportados: 0, vinculados: 0 }),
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

  const criarConta = async (quem: Quem, extra: object = {}) => {
    const resposta = await pedir(app, 'post', '/api/contas-fixas', cookies[quem], {
      descricao: 'Streaming ficticio',
      categoria: 'Serviços',
      formaPagamento: 'cartao',
      valor: 9000,
      pagoPor: quem,
      divisao: { tipo: 'meio' },
      diaVencimento: 10,
      mesInicio: '2026-12',
      ...extra,
    })
    expect(resposta.status).toBe(201)
    return (resposta.body as { id: number }).id
  }
  const MENSAL = fatura(linha('STREAMING FICTICIO', 'R$ 100,00'))
  const noMes = (quem: Quem, mes: string, texto = MENSAL) =>
    chamar(quem, '/api/importacoes/previa', { mes, texto })
  const vincular = async (quem: Quem, mes: string, contaFixaId: number, texto = MENSAL) => {
    const lida = (await noMes(quem, mes, texto)).corpo as { itens: { chave: string }[] }
    const itens = [{ chave: lida.itens[0]!.chave, incluir: true, contaFixaId }]
    return chamar(quem, '/api/importacoes', { mes, texto, itens })
  }
  const doMes = async (quem: Quem, mes: string) =>
    (
      (await pedir(app, 'get', `/api/lancamentos?mes=${mes}`, cookies[quem])).body as {
        lancamentos: object[]
      }
    ).lancamentos

  it('prévia mostra e sugere só as contas que a própria pessoa paga', async () => {
    const id = await criarConta(eu)
    expect((await noMes(eu, '2026-12')).corpo).toMatchObject({
      contasDoMes: [{ id, descricao: 'Streaming ficticio', valor: 9000 }],
      itens: [{ contaFixaSugerida: id }],
    })
    expect((await noMes(ela, '2026-12')).corpo).toMatchObject({
      contasDoMes: [],
      itens: [{ contaFixaSugerida: null }],
    })
    // Mês ainda não gerado, e a prévia não grava nada
    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.contaFixaMes.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(0)
  })

  it('vincula ao lançamento já gerado e fica um só', async () => {
    const id = await criarConta(eu)
    const [gerado] = (await doMes(eu, '2026-12')) as { id: number }[]
    expect(await vincular(eu, '2026-12', id)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 1, jaImportados: 0, vinculados: 1 }),
    )
    const depois = await doMes(eu, '2026-12')
    expect(depois).toHaveLength(1)
    expect(depois[0]).toMatchObject({
      id: gerado!.id,
      data: '2026-12-15',
      mes: '2026-12',
      descricao: 'Streaming ficticio',
      categoria: 'Serviços',
      formaPagamento: 'cartao',
      valor: 10000,
      divisao: { tipo: 'meio' },
      contaFixa: true,
      parcela: null,
    })
    expect(await banco.lancamento.findFirstOrThrow()).toMatchObject({
      descricaoNaFatura: 'STREAMING FICTICIO',
      chaveImportacao: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
    expect(await banco.contaFixa.findFirstOrThrow()).toMatchObject({ valorCentavos: 9000 })
    // A outra pessoa vê o mesmo lançamento dividido, uma vez
    expect(await doMes(ela, '2026-12')).toHaveLength(1)
    // Reimportar não duplica, e a conta do mês já não é candidata
    expect(await vincular(eu, '2026-12', id)).toStrictEqual(
      respostaJson(201, { mes: '2026-12', importados: 0, jaImportados: 1, vinculados: 0 }),
    )
    expect((await noMes(eu, '2026-12')).corpo).toMatchObject({
      contasDoMes: [],
      itens: [{ jaImportado: true, contaFixaSugerida: null }],
    })
    expect(await banco.lancamento.count()).toBe(1)
  })

  it('mês ainda não gerado é registrado e não gera de novo', async () => {
    const id = await criarConta(eu)
    expect((await vincular(eu, '2027-01', id)).status).toBe(201)
    expect(await doMes(eu, '2027-01')).toMatchObject([{ contaFixa: true, previsto: false }])
    expect(await doMes(eu, '2027-01')).toHaveLength(1)
    expect(await banco.contaFixaMes.findMany({ where: { mes: '2027-01' } })).toHaveLength(1)
    // Quando o mês chega, a geração não cria outro
    const emJaneiro = novoApp(banco, { agora: () => new Date('2027-01-15T12:00:00Z') })
    const lidos = await pedir(emJaneiro, 'get', '/api/lancamentos?mes=2027-01', cookies[eu])
    expect((lidos.body as { lancamentos: object[] }).lancamentos).toHaveLength(1)
  })

  it('no mês seguinte, sugere pelo nome que veio na fatura', async () => {
    const id = await criarConta(eu, { descricao: 'Video', valor: 1 })
    await criarConta(eu, { descricao: 'Outra conta', valor: 2 })
    const primeira = fatura(linha('PAGTO XYZ', 'R$ 100,00'))
    expect((await noMes(eu, '2026-12', primeira)).corpo).toMatchObject({
      itens: [{ contaFixaSugerida: null }],
    })
    expect((await vincular(eu, '2026-12', id, primeira)).status).toBe(201)
    const seguinte = fatura(linha('PAGTO XYZ', 'R$ 120,00'))
    expect((await noMes(eu, '2027-01', seguinte)).corpo).toMatchObject({
      itens: [{ contaFixaSugerida: id }],
    })
  })

  it('recusa conta da outra pessoa, de outra casa, repetida, parcela e estorno', async () => {
    const minha = await criarConta(eu)
    const dela = await criarConta(ela)
    const casa = await banco.casa.create({ data: { nome: 'Vizinha' } })
    const vizinho = await banco.usuario.create({
      data: {
        casaId: casa.id,
        papel: 'DONO',
        nome: 'Vizinho',
        email: 'vizinho@exemplo.com',
        senhaHash: 'hash-ficticio',
      },
    })
    const alheia = await banco.contaFixa.create({
      data: {
        casaId: casa.id,
        pagoPorId: vizinho.id,
        descricao: 'Alheia',
        categoria: 'Serviços',
        formaPagamento: 'CARTAO',
        valorCentavos: 100,
        divisao: 'MEIO',
        diaVencimento: 1,
        mesInicio: '2026-12',
      },
    })
    const texto = fatura(
      linha('STREAMING FICTICIO', 'R$ 90,00'),
      linha('OUTRA LOJA', 'R$ 10,00'),
      linha('LOJA INVENTADA', 'R$ 10,00', 'Parcela 2/10'),
      linha('ESTORNO FICTICIO', '-R$ 5,00'),
    )
    const lida = (await noMes(eu, '2026-12', texto)).corpo as { itens: { chave: string }[] }
    const [a, b, parcela, estorno] = lida.itens.map((item) => item.chave)
    const item = (chave: string | undefined, contaFixaId?: number) => ({
      chave,
      incluir: true,
      contaFixaId,
    })
    const naoConfere = erro(
      400,
      'A revisão não confere com o arquivo. Envie o arquivo de novo',
      ['itens'],
    )
    for (const itens of [
      [item(b), item(a, dela)],
      [item(a, alheia.id)],
      [item(a, 999_999)],
      [item(a, minha), item(b, minha)],
      [item(parcela, minha)],
      [item(estorno, minha)],
    ]) {
      expect(await confirmar(eu, itens, texto)).toStrictEqual(naoConfere)
    }
    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.contaFixaMes.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(0)
    await banco.contaFixa.delete({ where: { id: alheia.id } })
    await banco.usuario.delete({ where: { id: vizinho.id } })
    await banco.casa.delete({ where: { id: casa.id } })
  })

  it('a divisão enviada é ignorada no vinculado, e a personalizada é ajustada', async () => {
    const id = await criarConta(eu, {
      divisao: { tipo: 'personalizado', parteDono: 6000, parteOutra: 3000 },
    })
    const [chave] = (
      (await noMes(eu, '2026-12')).corpo as { itens: { chave: string }[] }
    ).itens.map((item) => item.chave)
    const itens = [{ chave, incluir: true, contaFixaId: id, divisao: { tipo: 'meio' } }]
    expect((await confirmar(eu, itens, MENSAL)).status).toBe(201)
    expect(await doMes(eu, '2026-12')).toMatchObject([
      { valor: 10000, divisao: { tipo: 'personalizado', parteDono: 7000, parteOutra: 3000 } },
    ])
  })

  it('duas confirmações ao mesmo tempo vinculam uma vez só', async () => {
    const id = await criarConta(eu)
    const respostas = await Promise.all([
      vincular(eu, '2027-01', id),
      vincular(eu, '2027-01', id),
    ])
    expect(respostas.map((resposta) => resposta.status)).toStrictEqual([201, 201])
    expect(await banco.lancamento.count()).toBe(1)
  })
})
