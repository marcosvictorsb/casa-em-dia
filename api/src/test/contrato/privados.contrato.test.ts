// Leitura, percentual, salário e reservas.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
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
  semCorpo,
  USUARIOS,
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
const ok = (corpo: unknown) => respostaJson(200, corpo)
const MES_INVALIDO = erro(400, 'Informe o mês no formato AAAA-MM')
const CONSULTAS_RUINS = ['', '?mes=2026-13', '?mes=12-2026', '?mes=1999-01', '?mes=2026-1&mes=2026-12']

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('%s', (eu, ela) => {
  it('GET /api/pessoas mostra só nome e posição', async () => {
    expect(await chamar(eu, 'get', '/api/pessoas')).toStrictEqual(
      ok(PESSOAS.map((pessoa) => ({ nome: USUARIOS[pessoa].nome, pessoa }))),
    )
  })

  it('GET /api/opcoes', async () => {
    expect(await chamar(eu, 'get', '/api/opcoes')).toStrictEqual(
      ok({
        categorias: [
          'Moradia',
          'Contas',
          'Supermercado',
          'Restaurantes',
          'Transporte',
          'Saúde',
          'Compras',
          'Serviços',
          'Outros',
        ],
        formasPagamento: ['cartao', 'pix', 'debito', 'dinheiro', 'descontoEmFolha'],
      }),
    )
  })

  it('GET /api/percentual', async () => {
    const resposta = await chamar(eu, 'get', '/api/percentual?mes=2026-12')
    expect(resposta).toStrictEqual(
      ok({ mes: '2026-12', percentualDono: 7000, podeEditar: eu === 'dono' }),
    )
    expect(await banco.percentual.count()).toBe(0)
  })

  it.each(CONSULTAS_RUINS)('consultas por mês recusam "%s"', async (consulta) => {
    for (const caminho of ['percentual', 'rendas', 'reservas']) {
      expect(await chamar(eu, 'get', `/api/${caminho}${consulta}`)).toStrictEqual(MES_INVALIDO)
    }
  })

  it('salário: criar, substituir, consultar e excluir, sem o outro ver', async () => {
    const vazia = ok([])
    expect(await chamar(eu, 'get', '/api/rendas?mes=2026-12')).toStrictEqual(vazia)
    const criada = await chamar(eu, 'put', '/api/rendas/2026-12', {
      valorCentavos: 400000,
      usuarioId: 1,
    })
    const renda = { id: expect.any(Number), mes: '2026-12', valorCentavos: 400000 }
    expect(criada).toStrictEqual(ok(renda))
    const { id } = criada.corpo as { id: number }
    expect(await chamar(eu, 'put', '/api/rendas/2026-12', { valorCentavos: 0 })).toStrictEqual(
      ok({ id, mes: '2026-12', valorCentavos: 0 }),
    )
    expect(await chamar(eu, 'get', '/api/rendas?mes=2026-12')).toStrictEqual(
      ok([{ id, mes: '2026-12', valorCentavos: 0 }]),
    )

    const naoAchou = erro(404, 'Salário não encontrado')
    expect(await chamar(ela, 'get', '/api/rendas?mes=2026-12')).toStrictEqual(vazia)
    expect(await chamar(ela, 'delete', '/api/rendas/2026-12')).toStrictEqual(naoAchou)
    expect(await banco.renda.count()).toBe(1)
    expect(await chamar(eu, 'delete', '/api/rendas/2026-12')).toStrictEqual(semCorpo())
    expect(await chamar(eu, 'delete', '/api/rendas/2026-12')).toStrictEqual(naoAchou)
  })

  it('salário: dados inválidos', async () => {
    const recusado = erro(400, 'Confira o salário', ['valorCentavos'])
    for (const valorCentavos of [-1, 1.5, '100', 2147483648, undefined]) {
      expect(await chamar(eu, 'put', '/api/rendas/2026-12', { valorCentavos })).toStrictEqual(
        recusado,
      )
    }
    // O mês vem antes do corpo, e aqui a resposta não aponta campos
    expect(await chamar(eu, 'put', '/api/rendas/2026-13', {})).toStrictEqual(MES_INVALIDO)
    expect(await chamar(eu, 'delete', '/api/rendas/2026-13')).toStrictEqual(MES_INVALIDO)
    expect(await banco.renda.count()).toBe(0)
  })

  it('reservas: criar, listar, mudar e excluir, sem o outro ver nem mexer', async () => {
    const dados = { mes: '2026-12', descricao: '  Viagem ', valorCentavos: 100 }
    const criada = await chamar(eu, 'post', '/api/reservas', { ...dados, usuarioId: 1 })
    const reserva = {
      id: expect.any(Number),
      mes: '2026-12',
      descricao: 'Viagem',
      valorCentavos: 100,
    }
    expect(criada).toStrictEqual(respostaJson(201, reserva))
    const { id } = criada.corpo as { id: number }
    const segunda = await chamar(eu, 'post', '/api/reservas', { ...dados, descricao: 'Curso' })
    const idDaSegunda = (segunda.corpo as { id: number }).id
    expect(await chamar(eu, 'get', '/api/reservas?mes=2026-12')).toStrictEqual(
      ok([
        { id, mes: '2026-12', descricao: 'Viagem', valorCentavos: 100 },
        { id: idDaSegunda, mes: '2026-12', descricao: 'Curso', valorCentavos: 100 },
      ]),
    )

    const naoAchou = erro(404, 'Reserva não encontrada')
    expect(await chamar(ela, 'get', '/api/reservas?mes=2026-12')).toStrictEqual(ok([]))
    expect(await chamar(ela, 'put', `/api/reservas/${id}`, dados)).toStrictEqual(naoAchou)
    expect(await chamar(ela, 'delete', `/api/reservas/${id}`)).toStrictEqual(naoAchou)
    for (const ruim of ['abc', '0', '-1', '1.5', '2147483648']) {
      expect(await chamar(eu, 'put', `/api/reservas/${ruim}`, dados)).toStrictEqual(naoAchou)
      expect(await chamar(eu, 'delete', `/api/reservas/${ruim}`)).toStrictEqual(naoAchou)
    }

    const mudada = { mes: '2027-01', descricao: 'Reforma', valorCentavos: 200 }
    expect(await chamar(eu, 'put', `/api/reservas/${id}`, mudada)).toStrictEqual(
      ok({ id, ...mudada }),
    )
    expect(await chamar(eu, 'delete', `/api/reservas/${id}`)).toStrictEqual(semCorpo())
    expect(await banco.reserva.count()).toBe(1)
  })

  it('reservas: dados inválidos', async () => {
    const recusado = (campos: string[]) => erro(400, 'Confira os dados da reserva', campos)
    for (const [metodo, caminho] of [
      ['post', '/api/reservas'],
      // O corpo é conferido antes de procurar a reserva
      ['put', '/api/reservas/999999'],
    ] as const) {
      expect(await chamar(eu, metodo, caminho, {})).toStrictEqual(
        recusado(['mes', 'descricao', 'valorCentavos']),
      )
      expect(
        await chamar(eu, metodo, caminho, { mes: '2026-12', descricao: ' ', valorCentavos: 0 }),
      ).toStrictEqual(recusado(['descricao', 'valorCentavos']))
    }
    expect(await banco.reserva.count()).toBe(0)
  })
})

describe('PUT /api/percentual/:mes', () => {
  const salvo = (mes: string, percentualDono: number) =>
    ok({ mes, percentualDono, podeEditar: true })
  const doMes = async (mes: string) =>
    ((await chamar('outra', 'get', `/api/percentual?mes=${mes}`)).corpo as {
      percentualDono: number
    }).percentualDono

  it('o dono muda o mês atual e os futuros acompanham', async () => {
    expect(
      await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: 6000 }),
    ).toStrictEqual(salvo('2026-12', 6000))
    expect(await doMes('2027-03')).toBe(6000)
    expect(await doMes('2026-11')).toBe(7000)
  })

  it('mudar um mês passado não muda os seguintes', async () => {
    expect(
      await chamar('dono', 'put', '/api/percentual/2026-10', { percentualDono: 0 }),
    ).toStrictEqual(salvo('2026-10', 0))
    expect(await doMes('2026-10')).toBe(0)
    expect(await doMes('2026-11')).toBe(7000)
  })

  it('a outra pessoa não muda, nem com dados ruins', async () => {
    const proibido = erro(403, 'Somente o dono da casa pode mudar o percentual')
    for (const [mes, corpo] of [
      ['2026-12', { percentualDono: 1 }],
      ['ruim', {}],
    ] as const) {
      expect(await chamar('outra', 'put', `/api/percentual/${mes}`, corpo)).toStrictEqual(proibido)
    }
    expect(await banco.percentual.count()).toBe(0)
  })

  it('dados inválidos', async () => {
    expect(await chamar('dono', 'put', '/api/percentual/2026-13', {})).toStrictEqual(
      erro(400, 'Informe o mês no formato AAAA-MM', ['mes']),
    )
    for (const percentualDono of [-1, 10001, 1.5, '50', undefined]) {
      expect(
        await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono }),
      ).toStrictEqual(erro(400, 'Confira o percentual', ['percentualDono']))
    }
    expect(
      await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: 1, salario: 1 }),
    ).toStrictEqual(erro(400, 'Confira o percentual', ['']))
    expect(await banco.percentual.count()).toBe(0)
  })
})
