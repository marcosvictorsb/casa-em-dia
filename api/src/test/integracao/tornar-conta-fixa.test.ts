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

let banco: Banco
let app: App
let cookies: Record<Quem, string>
let instante: Date

const hojeE = (dia: string) => {
  instante = new Date(`${dia}T12:00:00-03:00`)
}

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  app = novoApp(banco, { agora: () => instante })
  hojeE('2026-12-15')
  cookies = await entrarTodos(app)
}, 60_000)

beforeEach(async () => {
  await limparDados(banco)
  hojeE('2026-12-15')
})

afterAll(async () => {
  if (banco) await limparDados(banco)
  await banco?.$disconnect()
})

const lancar = async (quem: Quem, mudancas: object = {}) => {
  const resposta = await pedir(app, 'post', '/api/lancamentos', cookies[quem], {
    data: '2026-10-05',
    descricao: 'Academia',
    categoria: 'Contas',
    formaPagamento: 'pix',
    valor: 9000,
    pagoPor: quem,
    divisao: { tipo: 'meio' },
    ...mudancas,
  })
  expect(resposta.status).toBe(201)
  return resposta.body.id as number
}

const tornar = (quem: Quem, id: number, mudancas: object = {}) =>
  pedir(app, 'post', `/api/lancamentos/${id}/conta-fixa`, cookies[quem], {
    descricao: 'Mensalidade',
    categoria: 'Contas',
    formaPagamento: 'debito',
    valor: 9500,
    divisao: { tipo: 'meio' },
    diaVencimento: 31,
    ...mudancas,
  })

const listar = async (quem: Quem, mes: string) => {
  const resposta = await pedir(app, 'get', `/api/lancamentos?mes=${mes}`, cookies[quem])
  expect(resposta.status).toBe(200)
  return resposta.body.lancamentos as {
    id: number | string
    descricao: string
    valor: number
    data: string
    previsto: boolean
    podeVirarContaFixa: boolean
  }[]
}

const doBanco = async () =>
  (await banco.lancamento.findMany({ orderBy: [{ mes: 'asc' }, { id: 'asc' }] })).map(
    (l) => [l.mes, l.valorCentavos] as const,
  )

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('tornar conta fixa: %s', (eu, ela) => {
  it('não muda o lançamento e gera só os meses seguintes', async () => {
    const id = await lancar(eu)
    const antes = await banco.lancamento.findUniqueOrThrow({ where: { id } })
    const resposta = await tornar(eu, id)
    expect(resposta.status).toBe(201)
    expect(await banco.lancamento.findUniqueOrThrow({ where: { id } })).toEqual({
      ...antes,
      contaFixaId: resposta.body.id,
    })

    await listar(ela, '2026-12')
    await listar(eu, '2026-10')
    expect(await doBanco()).toEqual([
      ['2026-10', 9000],
      ['2026-11', 9500],
      ['2026-12', 9500],
    ])

    hojeE('2027-01-02')
    expect(await listar(ela, '2027-01')).toMatchObject([
      { descricao: 'Mensalidade', data: '2027-01-31', previsto: false },
    ])
    expect(await doBanco()).toHaveLength(4)
  })

  it('o lançamento excluído depois não volta', async () => {
    const id = await lancar(eu, { data: '2026-12-05' })
    await tornar(eu, id)
    expect((await pedir(app, 'delete', `/api/lancamentos/${id}`, cookies[eu])).status).toBe(204)
    expect(await listar(eu, '2026-12')).toEqual([])
    expect(await listar(eu, '2027-01')).toHaveLength(1)
  })

  it('de mês futuro: não duplica na previsão nem quando o mês chega', async () => {
    const id = await lancar(eu, { data: '2027-02-05' })
    expect(await listar(eu, '2027-02')).toMatchObject([{ id, podeVirarContaFixa: true }])
    expect((await tornar(eu, id)).status).toBe(201)

    // Antes do mês do lançamento não há conta, e nele só o próprio lançamento
    expect(await listar(eu, '2027-01')).toEqual([])
    for (const quem of [eu, ela]) {
      expect(await listar(quem, '2027-02')).toMatchObject([
        { id, previsto: false, valor: 9000, podeVirarContaFixa: false },
      ])
      expect(await listar(quem, '2027-03')).toMatchObject([{ previsto: true, valor: 9500 }])
      const resumo = await pedir(app, 'get', '/api/resumo?mes=2027-02', cookies[quem])
      expect(resumo.body.minhaParte).toBe(4500)
    }

    hojeE('2027-03-10')
    await listar(ela, '2027-03')
    expect(await doBanco()).toEqual([
      ['2027-02', 9000],
      ['2027-03', 9500],
    ])
  })

  it('pedidos ao mesmo tempo criam uma conta só', async () => {
    const id = await lancar(eu)
    const respostas = await Promise.all([1, 2, 3, 4, 5].map(() => tornar(eu, id)))
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409])
    expect(await banco.contaFixa.count()).toBe(1)
    expect(await banco.contaFixaMes.count()).toBe(1)
  })

  it('a conta é de quem pagou, e só essa pessoa a edita', async () => {
    // Lançado por quem está na outra ponta, em nome de quem pagou
    const resposta = await pedir(app, 'post', '/api/lancamentos', cookies[ela], {
      data: '2026-12-05',
      descricao: 'Academia',
      categoria: 'Contas',
      formaPagamento: 'pix',
      valor: 9000,
      pagoPor: eu,
      divisao: { tipo: 'meio' },
    })
    const id = resposta.body.id as number
    expect((await tornar(ela, id)).status).toBe(403)
    expect((await tornar(eu, id, { pagoPor: ela })).body).toMatchObject({
      pagoPor: eu,
      podeEditar: true,
    })
    const contas = await pedir(app, 'get', '/api/contas-fixas', cookies[ela])
    expect(contas.body.contas).toMatchObject([{ pagoPor: eu, podeEditar: false }])
  })

  it('a conta só minha não aparece para a outra pessoa', async () => {
    const id = await lancar(eu)
    await tornar(eu, id, { divisao: { tipo: eu === 'dono' ? 'soDono' : 'soOutra' } })
    const contas = await pedir(app, 'get', '/api/contas-fixas', cookies[ela])
    expect(contas.body.contas).toEqual([])
    // O lançamento continua dividido; os meses gerados são privados
    expect(await listar(ela, '2026-10')).toMatchObject([{ id }])
    expect(await listar(ela, '2026-12')).toEqual([])
  })

  it('sem a origem da tela, recusa', async () => {
    const id = await lancar(eu)
    const resposta = await pedir(app, 'post', `/api/lancamentos/${id}/conta-fixa`, cookies[eu], {})
      .set('Origin', 'http://outro.example.com')
    expect(resposta.status).toBe(403)
    expect(await banco.contaFixa.count()).toBe(0)
  })
})

describe('lançamento de conta fixa', () => {
  it.each(['dono', 'outra'] as const)('%s não muda o mês dele, só o resto', async (quem) => {
    const id = await lancar(quem, { data: '2026-12-05' })
    expect((await tornar(quem, id)).status).toBe(201)
    const editar = (mudancas: object) =>
      pedir(app, 'put', `/api/lancamentos/${id}`, cookies[quem], {
        data: '2026-12-20',
        descricao: 'Academia',
        categoria: 'Contas',
        formaPagamento: 'pix',
        valor: 9100,
        pagoPor: quem,
        divisao: { tipo: 'meio' },
        ...mudancas,
      })

    for (const mudancas of [{ data: '2027-01-05' }, { mes: '2027-01' }]) {
      const recusa = await editar(mudancas)
      expect(recusa.status).toBe(409)
      expect(recusa.body.campos).toEqual(['mes'])
    }
    // O mês recusado não fica com o percentual fixado
    expect(await banco.percentual.count({ where: { mes: '2027-01' } })).toBe(0)
    expect((await editar({})).status).toBe(200)
  })
})
