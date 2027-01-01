import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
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

const NAO_ACHOU = erro(404, 'Conta fixa não encontrada')
const SO_QUEM_PAGA = erro(403, 'Somente quem paga pode editar ou desativar')
const ANTIGO = erro(400, 'O mês de início pode ser de até 24 meses atrás', ['mesInicio'])

const conta = (pagoPor: Quem, mudancas: object = {}) => ({
  descricao: 'Aluguel',
  categoria: 'Moradia',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor,
  divisao: { tipo: 'proporcional' },
  diaVencimento: 10,
  mesInicio: '2026-12',
  ...mudancas,
})

const parte = (quem: Quem) => (quem === 'dono' ? 700 : 300)

const lida = (pagoPor: Quem, quemVe: Quem, id: unknown, mudancas: object = {}) => ({
  id,
  ...conta(pagoPor),
  ativa: true,
  podeEditar: pagoPor === quemVe,
  minhaParte: parte(quemVe),
  ...mudancas,
})

async function criar(quem: Quem, mudancas: object = {}) {
  const resposta = await chamar(quem, 'post', '/api/contas-fixas', conta(quem, mudancas))
  expect(resposta.status).toBe(201)
  return (resposta.corpo as { id: number }).id
}

const lista = (contas: unknown[], valor: number, minhaParte: number) =>
  respostaJson(200, {
    mes: '2026-12',
    percentualDono: 7000,
    totais: { valor, minhaParte },
    contas,
  })

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('contas fixas: %s', (eu, ela) => {
  const soDela = { tipo: ela === 'dono' ? 'soDono' : 'soOutra' }

  it('POST cria sem gerar, e GET lista para os dois com totais', async () => {
    const criada = await chamar(eu, 'post', '/api/contas-fixas', {
      ...conta(eu),
      ativa: false,
      casaId: 99,
    })
    expect(criada).toStrictEqual(respostaJson(201, lida(eu, eu, expect.any(Number))))
    expect(await banco.lancamento.count()).toBe(0)
    const { id } = criada.corpo as { id: number }
    // Início futuro aparece na lista, mas fora dos totais
    const futura = await criar(eu, { mesInicio: '2027-05', diaVencimento: 20 })
    for (const quem of [eu, ela]) {
      expect(await chamar(quem, 'get', '/api/contas-fixas')).toStrictEqual(
        lista(
          [
            lida(eu, quem, id),
            lida(eu, quem, futura, { mesInicio: '2027-05', diaVencimento: 20 }),
          ],
          1000,
          parte(quem),
        ),
      )
    }
  })

  it('o que é só da outra pessoa não aparece nem pode ser mexido', async () => {
    const id = await criar(ela, { divisao: soDela })
    expect(await chamar(eu, 'get', '/api/contas-fixas')).toStrictEqual(lista([], 0, 0))
    for (const alvo of [id, 999999999, 'abc', 0, 2147483648]) {
      expect(await chamar(eu, 'put', `/api/contas-fixas/${alvo}`, {})).toStrictEqual(NAO_ACHOU)
      expect(await chamar(eu, 'put', `/api/contas-fixas/${alvo}/ativa`, {})).toStrictEqual(
        NAO_ACHOU,
      )
    }
  })

  it('quem não paga vê, mas não edita', async () => {
    const id = await criar(ela)
    expect(await chamar(eu, 'put', `/api/contas-fixas/${id}`, conta(eu))).toStrictEqual(
      SO_QUEM_PAGA,
    )
    expect(
      await chamar(eu, 'put', `/api/contas-fixas/${id}/ativa`, { ativa: false }),
    ).toStrictEqual(SO_QUEM_PAGA)
  })

  it('POST e PUT: dados inválidos', async () => {
    const id = await criar(eu)
    const recusado = (campos: string[]) => erro(400, 'Confira os dados da conta fixa', campos)
    const casos: [object, ReturnType<typeof erro>][] = [
      [
        {},
        recusado([
          'descricao',
          'categoria',
          'formaPagamento',
          'valor',
          'pagoPor',
          'divisao',
          'diaVencimento',
          'mesInicio',
        ]),
      ],
      [conta(eu, { diaVencimento: 32 }), recusado(['diaVencimento'])],
      [conta(eu, { diaVencimento: 0, mesInicio: 'x' }), recusado(['diaVencimento', 'mesInicio'])],
      [
        conta(eu, { divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } }),
        erro(400, 'As partes personalizadas devem somar o total', ['divisao']),
      ],
      [
        conta(ela, { divisao: soDela }),
        erro(400, 'Você precisa ter parte em um gasto pago pela outra pessoa', ['divisao']),
      ],
      [conta(eu, { mesInicio: '2024-11' }), ANTIGO],
    ]
    for (const [corpo, esperado] of casos) {
      expect(await chamar(eu, 'post', '/api/contas-fixas', corpo)).toStrictEqual(esperado)
      expect(await chamar(eu, 'put', `/api/contas-fixas/${id}`, corpo)).toStrictEqual(esperado)
    }
    expect(await banco.contaFixa.count()).toBe(1)
  })

  it('o início pode ficar até 24 meses atrás; um mais antigo se mantém, sem recuar', async () => {
    const id = await criar(eu, { mesInicio: '2024-12' })
    await banco.contaFixa.update({ where: { id }, data: { mesInicio: '2024-01' } })
    const editar = (mesInicio: string) =>
      chamar(eu, 'put', `/api/contas-fixas/${id}`, conta(eu, { mesInicio }))
    expect(await editar('2023-12')).toStrictEqual(ANTIGO)
    expect(await editar('2024-01')).toStrictEqual(
      respostaJson(200, lida(eu, eu, id, { mesInicio: '2024-01' })),
    )
  }, 30_000)

  it('PUT gera o vencido com os valores antigos e depois substitui', async () => {
    const id = await criar(eu)
    const mudancas = { valor: 2000, descricao: 'Novo aluguel' }
    const resposta = await chamar(eu, 'put', `/api/contas-fixas/${id}`, conta(eu, mudancas))
    expect(resposta).toStrictEqual(
      respostaJson(200, lida(eu, eu, id, { ...mudancas, minhaParte: parte(eu) * 2 })),
    )
    const gerados = await banco.lancamento.findMany()
    expect(gerados.map((l) => l.valorCentavos)).toStrictEqual([1000])
  })

  it('PUT: pagador trocado no meio do pedido responde 404', async () => {
    const id = await criar(eu)
    const outro = await banco.usuario.findFirstOrThrow({
      where: { papel: ela === 'dono' ? 'DONO' : 'OUTRA' },
    })
    const emDisputa = novoApp(
      bancoCom(banco, 'contaFixa', () =>
        banco.contaFixa.update({ where: { id }, data: { pagoPorId: outro.id } }),
      ),
    )
    expect(
      await chamar(eu, 'put', `/api/contas-fixas/${id}`, conta(eu), emDisputa),
    ).toStrictEqual(NAO_ACHOU)
  })

  it('desativar e reativar', async () => {
    const id = await criar(eu, { mesInicio: '2026-11' })
    const situacao = (ativa: unknown) =>
      chamar(eu, 'put', `/api/contas-fixas/${id}/ativa`, { ativa })
    expect(await situacao(false)).toStrictEqual(
      respostaJson(200, lida(eu, eu, id, { mesInicio: '2026-11', ativa: false })),
    )
    expect(await banco.lancamento.count()).toBe(2)
    // Desativada continua na lista, fora dos totais
    expect(await chamar(eu, 'get', '/api/contas-fixas')).toStrictEqual(
      lista([lida(eu, eu, id, { mesInicio: '2026-11', ativa: false })], 0, 0),
    )
    expect(await situacao(true)).toStrictEqual(
      respostaJson(200, lida(eu, eu, id, { mesInicio: '2026-11' })),
    )
    expect(await situacao(true)).toStrictEqual(
      respostaJson(200, lida(eu, eu, id, { mesInicio: '2026-11' })),
    )
    expect(await banco.lancamento.count()).toBe(2)
    for (const ruim of ['sim', undefined]) {
      expect(await situacao(ruim)).toStrictEqual(
        erro(400, 'Informe se a conta está ativa', ['ativa']),
      )
    }
  })
})
