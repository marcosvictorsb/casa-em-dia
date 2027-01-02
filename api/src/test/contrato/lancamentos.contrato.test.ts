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
  semCorpo,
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

const chamar = async (quem: Quem, metodo: Metodo, caminho: string, corpo?: object, em = app) =>
  retrato(await pedir(em, metodo, caminho, cookies[quem], corpo))

const NAO_ACHOU = erro(404, 'Lançamento não encontrado')
const SO_QUEM_PAGOU = erro(403, 'Somente quem pagou pode editar ou excluir')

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

/** A resposta esperada para um gasto gravado. */
const lido = (pagoPor: Quem, quemVe: Quem, id: unknown, mudancas: object = {}) => ({
  id,
  mes: '2026-12',
  ...gasto(pagoPor),
  contaFixa: false,
  previsto: false,
  podeEditar: pagoPor === quemVe,
  ...mudancas,
})

/** No GET, cada item diz ainda se pode virar conta fixa. */
const listado = (pagoPor: Quem, quemVe: Quem, id: unknown, mudancas: object = {}) => ({
  ...lido(pagoPor, quemVe, id, mudancas),
  parcela: null,
  podeVirarContaFixa: pagoPor === quemVe,
})

async function criar(quem: Quem, mudancas: object = {}) {
  const resposta = await chamar(quem, 'post', '/api/lancamentos', gasto(quem, mudancas))
  expect(resposta.status).toBe(201)
  return (resposta.corpo as { id: number }).id
}

const conta = (pagoPor: Quem, mudancas: object = {}) => ({
  descricao: 'Internet',
  categoria: 'Contas',
  formaPagamento: 'debito',
  valor: 500,
  pagoPor,
  divisao: { tipo: 'meio' },
  diaVencimento: 31,
  mesInicio: '2026-12',
  ...mudancas,
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('lançamentos: %s', (eu, ela) => {
  const soMeu = { tipo: eu === 'dono' ? 'soDono' : 'soOutra' }
  const soDela = { tipo: ela === 'dono' ? 'soDono' : 'soOutra' }

  it('POST cria e GET devolve o mesmo, para os dois quando é dividido', async () => {
    const criado = await chamar(eu, 'post', '/api/lancamentos', {
      ...gasto(eu, { descricao: '  Mercado ' }),
      id: 1,
      casaId: 99,
      contaFixaId: 1,
    })
    expect(criado).toStrictEqual(respostaJson(201, lido(eu, eu, expect.any(Number))))
    const { id } = criado.corpo as { id: number }
    for (const quem of [eu, ela]) {
      expect(await chamar(quem, 'get', '/api/lancamentos?mes=2026-12')).toStrictEqual(
        respostaJson(200, {
          mes: '2026-12',
          percentualDono: 7000,
          previsao: false,
          lancamentos: [listado(eu, quem, id)],
        }),
      )
    }
  })

  it('o que é só meu não aparece para o outro', async () => {
    await criar(eu, { divisao: soMeu })
    const resposta = await chamar(ela, 'get', '/api/lancamentos?mes=2026-12')
    expect((resposta.corpo as { lancamentos: unknown[] }).lancamentos).toStrictEqual([])
  })

  it('aceita mês diferente da data, personalizado e estorno', async () => {
    const mudancas = {
      mes: '2027-01',
      valor: -1000,
      formaPagamento: 'descontoEmFolha',
      divisao: { tipo: 'personalizado', parteDono: -400, parteOutra: -600 },
    }
    expect(await chamar(eu, 'post', '/api/lancamentos', gasto(eu, mudancas))).toStrictEqual(
      respostaJson(201, lido(eu, eu, expect.any(Number), mudancas)),
    )
  })

  it('posso lançar o que a outra pessoa pagou se tenho parte, e não posso editar', async () => {
    const criado = await chamar(eu, 'post', '/api/lancamentos', gasto(ela))
    expect(criado).toStrictEqual(respostaJson(201, lido(ela, eu, expect.any(Number))))
    const { id } = criado.corpo as { id: number }
    expect(await chamar(eu, 'put', `/api/lancamentos/${id}`, gasto(eu))).toStrictEqual(
      SO_QUEM_PAGOU,
    )
    expect(await chamar(eu, 'delete', `/api/lancamentos/${id}`)).toStrictEqual(SO_QUEM_PAGOU)
  })

  it('POST e PUT: dados inválidos', async () => {
    const id = await criar(eu)
    const recusado = (campos: string[]) => erro(400, 'Confira os dados do lançamento', campos)
    const casos: [object, ReturnType<typeof erro>][] = [
      [
        {},
        recusado([
          'data',
          'descricao',
          'categoria',
          'formaPagamento',
          'valor',
          'pagoPor',
          'divisao',
        ]),
      ],
      [gasto(eu, { data: '1999-01-01' }), recusado(['data'])],
      [gasto(eu, { data: '2026-02-30' }), recusado(['data'])],
      [gasto(eu, { mes: '2026-13' }), recusado(['mes'])],
      [gasto(eu, { valor: 0 }), recusado(['valor'])],
      [gasto(eu, { valor: 2147483648 }), recusado(['valor'])],
      [gasto(eu, { divisao: { tipo: 'x' } }), recusado(['divisao.tipo'])],
      [
        gasto(eu, { divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } }),
        erro(400, 'As partes personalizadas devem somar o total', ['divisao']),
      ],
      [
        gasto(eu, { divisao: { tipo: 'personalizado', parteDono: 1100, parteOutra: -100 } }),
        erro(400, 'As partes personalizadas devem ter o mesmo sinal do total', ['divisao']),
      ],
      [
        gasto(ela, { divisao: soDela }),
        erro(400, 'Você precisa ter parte em um gasto pago pela outra pessoa', ['divisao']),
      ],
    ]
    for (const [corpo, esperado] of casos) {
      expect(await chamar(eu, 'post', '/api/lancamentos', corpo)).toStrictEqual(esperado)
      expect(await chamar(eu, 'put', `/api/lancamentos/${id}`, corpo)).toStrictEqual(esperado)
    }
    expect(await banco.lancamento.count()).toBe(1)
  })

  it('PUT substitui o lançamento inteiro', async () => {
    const id = await criar(eu)
    const mudancas = { descricao: 'Feira', valor: 2000, divisao: { tipo: 'meio' } }
    expect(await chamar(eu, 'put', `/api/lancamentos/${id}`, gasto(eu, mudancas))).toStrictEqual(
      respostaJson(200, lido(eu, eu, id, mudancas)),
    )
  })

  it('PUT pode passar o pagamento para a outra pessoa', async () => {
    const id = await criar(eu)
    expect(await chamar(eu, 'put', `/api/lancamentos/${id}`, gasto(ela))).toStrictEqual(
      respostaJson(200, lido(ela, eu, id)),
    )
  })

  it('PUT e DELETE: não encontrado, invisível e id inválido', async () => {
    const dela = await criar(ela, { divisao: soDela })
    // O endereço é conferido antes do corpo
    for (const id of [dela, 999999999, 'abc', 0, -1, 2147483648, 'previsto-1']) {
      expect(await chamar(eu, 'put', `/api/lancamentos/${id}`, {})).toStrictEqual(NAO_ACHOU)
      expect(await chamar(eu, 'delete', `/api/lancamentos/${id}`)).toStrictEqual(NAO_ACHOU)
    }
    expect(await banco.lancamento.count()).toBe(1)
  })

  it('DELETE', async () => {
    const id = await criar(eu)
    expect(await chamar(eu, 'delete', `/api/lancamentos/${id}`)).toStrictEqual(semCorpo())
    expect(await chamar(eu, 'delete', `/api/lancamentos/${id}`)).toStrictEqual(NAO_ACHOU)
  })

  it('PUT e DELETE: pagador trocado no meio do pedido responde 404', async () => {
    const outro = await banco.usuario.findFirstOrThrow({
      where: { papel: ela === 'dono' ? 'DONO' : 'OUTRA' },
    })
    for (const metodo of ['put', 'delete'] as const) {
      const id = await criar(eu)
      const emDisputa = novoApp(
        bancoCom(banco, 'lancamento', () =>
          banco.lancamento.update({ where: { id }, data: { pagoPorId: outro.id } }),
        ),
      )
      const corpo = metodo === 'put' ? gasto(eu) : undefined
      expect(
        await chamar(eu, metodo, `/api/lancamentos/${id}`, corpo, emDisputa),
      ).toStrictEqual(NAO_ACHOU)
    }
    expect(await banco.lancamento.count()).toBe(2)
  })

  it('excluir em lote', async () => {
    const ids = [await criar(eu), await criar(eu)]
    expect(
      await chamar(eu, 'post', '/api/lancamentos/excluir', { ids: [...ids, ids[0]] }),
    ).toStrictEqual(respostaJson(200, { excluidos: 2 }))
    expect(await banco.lancamento.count()).toBe(0)
  })

  it('excluir em lote é tudo ou nada', async () => {
    const meu = await criar(eu)
    const visivel = await criar(ela)
    const invisivel = await criar(ela, { divisao: soDela })
    const excluir = (ids: number[]) => chamar(eu, 'post', '/api/lancamentos/excluir', { ids })
    expect(await excluir([meu, visivel])).toStrictEqual(SO_QUEM_PAGOU)
    expect(await excluir([meu, invisivel])).toStrictEqual(NAO_ACHOU)
    expect(await excluir([meu, visivel, invisivel])).toStrictEqual(NAO_ACHOU)
    expect(await excluir([meu, 999999999])).toStrictEqual(NAO_ACHOU)
    expect(await banco.lancamento.count()).toBe(3)
  })

  it('excluir em lote: dados inválidos', async () => {
    const recusado = (campos: string[]) => erro(400, 'Confira os lançamentos escolhidos', campos)
    const excluir = (corpo: object) => chamar(eu, 'post', '/api/lancamentos/excluir', corpo)
    expect(await excluir({})).toStrictEqual(recusado(['ids']))
    expect(await excluir({ ids: [] })).toStrictEqual(recusado(['ids']))
    expect(await excluir({ ids: [1, -1] })).toStrictEqual(recusado(['ids.1']))
    const demais = Array.from({ length: 2001 }, (_, i) => i + 1)
    expect(await excluir({ ids: demais })).toStrictEqual(recusado(['ids']))
    // Repetidos não contam para o limite
    expect(await excluir({ ids: Array(2001).fill(999999999) })).toStrictEqual(NAO_ACHOU)
  })

  it('excluir em lote: mudança no meio do pedido não exclui nada', async () => {
    const ids = [await criar(eu), await criar(eu)]
    const emDisputa = novoApp(
      bancoCom(banco, 'lancamento', () =>
        banco.lancamento.delete({ where: { id: ids[0] } }),
      ),
    )
    expect(
      await chamar(eu, 'post', '/api/lancamentos/excluir', { ids }, emDisputa),
    ).toStrictEqual(NAO_ACHOU)
    expect(await banco.lancamento.count()).toBe(1)
  })

  it('excluir em lote: falha do banco é 500', async () => {
    const ids = [await criar(eu)]
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebrado = novoApp(
      bancoCom(banco, 'lancamento', () => Promise.reject(new Error('falha'))),
    )
    expect(await chamar(eu, 'post', '/api/lancamentos/excluir', { ids }, quebrado)).toStrictEqual(
      erro(500, 'Erro interno'),
    )
    log.mockRestore()
  })

  const virar = (mudancas: object = {}) => ({
    ...conta(eu),
    ...mudancas,
    // Nenhum dos dois vem da tela: são descartados
    pagoPor: ela,
    mesInicio: '2025-01',
  })
  const tornar = (quem: Quem, id: number | string, corpo: object = virar()) =>
    chamar(quem, 'post', `/api/lancamentos/${id}/conta-fixa`, corpo)

  it('POST conta-fixa cria a conta com o pagador e o mês do lançamento', async () => {
    const id = await criar(eu, { mes: '2027-01', divisao: { tipo: 'meio' } })
    const resposta = await tornar(eu, id)
    const idDaConta = (resposta.corpo as { id: number }).id
    const esperada = {
      id: idDaConta,
      ...conta(eu, { mesInicio: '2027-01' }),
      ativa: true,
      podeEditar: true,
      minhaParte: 250,
    }
    expect(resposta).toStrictEqual(respostaJson(201, esperada))
    // O lançamento só ganha o vínculo, e o mês dele não é previsto de novo
    for (const quem of [eu, ela]) {
      expect(await chamar(quem, 'get', '/api/lancamentos?mes=2027-01')).toStrictEqual(
        respostaJson(200, {
          mes: '2027-01',
          percentualDono: 7000,
          previsao: true,
          lancamentos: [
            {
              ...listado(eu, quem, id, { mes: '2027-01', divisao: { tipo: 'meio' } }),
              contaFixa: true,
              parcela: null,
              podeVirarContaFixa: false,
            },
          ],
        }),
      )
    }
  })

  it('POST conta-fixa: quem não vê recebe 404 e quem não pagou, 403', async () => {
    const dividido = await criar(eu)
    const privado = await criar(eu, { divisao: soMeu })
    expect(await tornar(ela, dividido)).toStrictEqual(
      erro(403, 'Somente quem pagou pode tornar o lançamento uma conta fixa'),
    )
    expect(await tornar(ela, privado, {})).toStrictEqual(NAO_ACHOU)
    for (const id of [999999999, 'abc', 0, 2147483648, 'previsto-1']) {
      expect(await tornar(eu, id, {})).toStrictEqual(NAO_ACHOU)
    }
    expect(await banco.contaFixa.count()).toBe(0)
  })

  it('POST conta-fixa: recusa o que já é de conta fixa, o importado e o estorno', async () => {
    const jaE = await criar(eu)
    expect((await tornar(eu, jaE)).status).toBe(201)
    const importado = await criar(eu)
    const { pagoPorId } = await banco.lancamento.findUniqueOrThrow({ where: { id: importado } })
    await banco.lancamento.update({
      where: { id: importado },
      data: { chaveImportacao: 'a'.repeat(64), importadoPorId: pagoPorId },
    })
    const estorno = await criar(eu, { valor: -500 })
    for (const [id, mensagem] of [
      [jaE, 'Este lançamento já é de uma conta fixa'],
      [importado, 'Item importado da fatura não pode virar conta fixa'],
      [estorno, 'Estorno não pode virar conta fixa'],
    ] as const) {
      expect(await tornar(eu, id)).toStrictEqual(erro(409, mensagem))
    }
    expect(await banco.contaFixa.count()).toBe(1)
  })

  it('POST conta-fixa: dados inválidos e mês antigo demais', async () => {
    const id = await criar(eu)
    const recusado = (campos: string[]) => erro(400, 'Confira os dados da conta fixa', campos)
    expect(await tornar(eu, id, {})).toStrictEqual(
      recusado(['descricao', 'categoria', 'formaPagamento', 'valor', 'divisao', 'diaVencimento']),
    )
    expect(await tornar(eu, id, virar({ valor: 0 }))).toStrictEqual(recusado(['valor']))
    expect(
      await tornar(
        eu,
        id,
        virar({ divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } }),
      ),
    ).toStrictEqual(erro(400, 'As partes personalizadas devem somar o total', ['divisao']))

    const antigo = await criar(eu, { mes: '2024-11' })
    expect(await tornar(eu, antigo)).toStrictEqual(
      erro(400, 'O mês de início pode ser de até 24 meses atrás', ['mesInicio']),
    )
    expect(await banco.contaFixa.count()).toBe(0)
    expect(await banco.contaFixaMes.count()).toBe(0)
    expect((await tornar(eu, await criar(eu, { mes: '2024-12' }))).status).toBe(201)
  })

  it('GET: mês inválido', async () => {
    for (const consulta of ['', '?mes=2026-13']) {
      expect(await chamar(eu, 'get', `/api/lancamentos${consulta}`)).toStrictEqual(
        erro(400, 'Informe o mês no formato AAAA-MM'),
      )
    }
  })

  it('GET de mês futuro prevê as contas fixas sem gravar', async () => {
    const criada = await chamar(eu, 'post', '/api/contas-fixas', conta(eu))
    const { id } = criada.corpo as { id: number }
    expect(await chamar(ela, 'get', '/api/lancamentos?mes=2027-02')).toStrictEqual(
      respostaJson(200, {
        mes: '2027-02',
        percentualDono: 7000,
        previsao: true,
        lancamentos: [
          {
            id: `previsto-${id}`,
            data: '2027-02-28',
            mes: '2027-02',
            descricao: 'Internet',
            categoria: 'Contas',
            formaPagamento: 'debito',
            valor: 500,
            pagoPor: eu,
            divisao: { tipo: 'meio' },
            contaFixa: true,
            previsto: true,
            podeEditar: false,
            parcela: null,
            podeVirarContaFixa: false,
          },
        ],
      }),
    )
    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(0)
  })

  it('GET do mês atual gera a conta fixa uma vez só', async () => {
    await chamar(eu, 'post', '/api/contas-fixas', conta(eu))
    const esperado = respostaJson(200, {
      mes: '2026-12',
      percentualDono: 7000,
      previsao: false,
      lancamentos: [
        {
          id: expect.any(Number),
          data: '2026-12-31',
          mes: '2026-12',
          descricao: 'Internet',
          categoria: 'Contas',
          formaPagamento: 'debito',
          valor: 500,
          pagoPor: eu,
          divisao: { tipo: 'meio' },
          contaFixa: true,
          previsto: false,
          podeEditar: true,
          parcela: null,
          podeVirarContaFixa: false,
        },
      ],
    })
    expect(await chamar(eu, 'get', '/api/lancamentos?mes=2026-12')).toStrictEqual(esperado)
    expect(await chamar(eu, 'get', '/api/lancamentos?mes=2026-12')).toStrictEqual(esperado)
  })
})
