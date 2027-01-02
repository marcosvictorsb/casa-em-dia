import '@configs/env'
import { cartao, contasDaCasa, plano } from '../../../../dominio/src/exemplo.fixture'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { criarApp } from '../../app'
import type { Banco } from '@infra/database/banco'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories'

const ORIGEM = 'http://localhost:5173'
const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'

// Dados fictícios
const ambiente = {
  CASA_NOME: 'Casa de teste',
  USUARIO_DONO_NOME: 'Ana Teste',
  USUARIO_DONO_EMAIL: 'ana@example.com',
  USUARIO_DONO_SENHA: 'senha-ficticia-ana',
  USUARIO_OUTRA_NOME: 'Bia Teste',
  USUARIO_OUTRA_EMAIL: 'bia@example.com',
  USUARIO_OUTRA_SENHA: 'senha-ficticia-bia',
}

type Eu = 'dono' | 'outra'
type Metodo = 'get' | 'post' | 'put' | 'delete'

const MES = '2026-07'

let banco: Banco
let app: ReturnType<typeof criarApp>
let instante: Date
const cookies = { dono: '', outra: '' }

const como = (quem: Eu, metodo: Metodo, caminho: string) =>
  request(app)[metodo](caminho).set('Cookie', cookies[quem]).set('Origin', ORIGEM)

const gasto = async (quem: Eu, extra: object = {}) => {
  const resposta = await como(quem, 'post', '/api/lancamentos').send({
    data: `${MES}-05`,
    descricao: 'Mercado',
    categoria: 'Supermercado',
    formaPagamento: 'pix',
    valor: 10000,
    pagoPor: quem,
    divisao: { tipo: 'proporcional' },
    ...extra,
  })
  expect(resposta.status).toBe(201)
  return resposta.body as { id: number }
}

const resumo = async (quem: Eu, mes = MES) => {
  const resposta = await como(quem, 'get', `/api/resumo?mes=${mes}`)
  expect(resposta.status).toBe(200)
  return resposta.body
}

const salario = (quem: Eu, valorCentavos: number, mes = MES) =>
  como(quem, 'put', `/api/rendas/${mes}`).send({ valorCentavos })

const reserva = (quem: Eu, valorCentavos: number, descricao = 'Poupança') =>
  como(quem, 'post', '/api/reservas').send({ mes: MES, descricao, valorCentavos })

const pagar = (quem: Eu, valor: number, faltaVista: number, extra: object = {}) =>
  como(quem, 'post', '/api/acerto/pagamentos').send({ mes: MES, valor, faltaVista, ...extra })

const percentual = (quem: Eu, mes: string, corpo: object) =>
  como(quem, 'put', `/api/percentual/${mes}`).send(corpo)

const percentualDe = async (mes: string) =>
  (await como('outra', 'get', `/api/percentual?mes=${mes}`)).body.percentualDono as number

const lancarExemplo = async () => {
  for (const item of [...contasDaCasa, ...cartao, plano]) {
    await gasto(item.pagoPor, {
      descricao: item.descricao,
      valor: item.valor,
      divisao: item.divisao,
    })
  }
}

const limpar = async () => {
  await banco.pagamentoAcerto.deleteMany()
  await banco.lancamento.deleteMany()
  await banco.contaFixaMes.deleteMany()
  await banco.contaFixa.deleteMany()
  await banco.reserva.deleteMany()
  await banco.renda.deleteMany()
  await banco.percentual.deleteMany()
}

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await esvaziar(banco)
  await criarCasaComUsuarios(banco, ambiente)
  app = criarApp({
    banco,
    segredoJwt: SEGREDO,
    origens: [ORIGEM],
    producao: false,
    agora: () => instante,
  })
  for (const [quem, papel] of [
    ['dono', 'DONO'],
    ['outra', 'OUTRA'],
  ] as const) {
    const resposta = await request(app)
      .post('/api/login')
      .set('Origin', ORIGEM)
      .send({
        email: ambiente[`USUARIO_${papel}_EMAIL`],
        senha: ambiente[`USUARIO_${papel}_SENHA`],
      })
    cookies[quem] = resposta.headers['set-cookie']![0]!.split(';')[0]!
  }
}, 60_000)

beforeEach(async () => {
  await limpar()
  instante = new Date('2026-07-15T12:00:00-03:00')
})

afterAll(async () => {
  if (banco) await limpar()
  await banco?.$disconnect()
})

describe('acesso', () => {
  it.each([
    ['get', '/api/resumo?mes=2026-07'],
    ['get', '/api/percentual?mes=2026-07'],
    ['put', '/api/percentual/2026-07'],
    ['put', '/api/rendas/2026-07'],
    ['delete', '/api/rendas/2026-07'],
    ['post', '/api/reservas'],
    ['put', '/api/reservas/1'],
    ['delete', '/api/reservas/1'],
    ['post', '/api/acerto/pagamentos'],
    ['delete', '/api/acerto/pagamentos/1'],
  ] as const)('%s %s exige login', async (metodo, caminho) => {
    const resposta = await request(app)[metodo](caminho).set('Origin', ORIGEM)
    expect(resposta.status).toBe(401)
  })

  it('recusa alteração de outra origem', async () => {
    const resposta = await como('dono', 'put', `/api/percentual/${MES}`)
      .set('Origin', 'http://outro.example.com')
      .send({ percentualDono: 5000 })
    expect(resposta.status).toBe(403)
  })
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('salário e reservas: %s', (eu, ela) => {
  it('cria, edita e exclui só os próprios', async () => {
    expect((await salario(eu, 400000)).body).toMatchObject({ mes: MES, valorCentavos: 400000 })
    expect((await salario(eu, 450000)).status).toBe(200)
    expect((await salario(eu, 450000)).status).toBe(200)
    const criada = (await reserva(eu, 30000)).body
    const corpo = { mes: MES, descricao: 'Viagem', valorCentavos: 35000, usuarioId: 999 }

    expect((await como(ela, 'get', `/api/rendas?mes=${MES}`)).body).toEqual([])
    expect((await como(ela, 'get', `/api/reservas?mes=${MES}`)).body).toEqual([])
    expect((await como(ela, 'put', `/api/reservas/${criada.id}`).send(corpo)).status).toBe(404)
    expect((await como(ela, 'delete', `/api/reservas/${criada.id}`)).status).toBe(404)
    expect((await como(ela, 'delete', `/api/rendas/${MES}`)).status).toBe(404)
    const dela = await resumo(ela)
    expect(dela).toMatchObject({ salario: null, sobra: null, reservas: [], totalReservas: 0 })
    // O último salário informado também é só de quem informou
    const depois = '2099-01'
    const meu = await como(eu, 'get', `/api/resumo?mes=${depois}`)
    expect(meu.body).toMatchObject({ salario: 450000, salarioDeMes: MES })
    const outro = await como(ela, 'get', `/api/resumo?mes=${depois}`)
    expect(outro.body).toMatchObject({ salario: null, salarioDeMes: null, sobra: null })

    expect((await como(eu, 'put', `/api/reservas/${criada.id}`).send(corpo)).body).toEqual({
      id: criada.id,
      mes: MES,
      descricao: 'Viagem',
      valorCentavos: 35000,
    })
    expect(await resumo(eu)).toMatchObject({
      salario: 450000,
      totalReservas: 35000,
      sobra: 415000,
    })

    expect((await como(eu, 'delete', `/api/reservas/${criada.id}`)).status).toBe(204)
    expect((await como(eu, 'delete', `/api/rendas/${MES}`)).status).toBe(204)
    expect(await resumo(eu)).toMatchObject({ salario: null, sobra: null, reservas: [] })
  })

  it('recusa valores inválidos', async () => {
    expect((await salario(eu, -1)).status).toBe(400)
    expect((await salario(eu, 10.5)).status).toBe(400)
    expect((await salario(eu, 100, '2026-13')).status).toBe(400)
    expect((await reserva(eu, 0)).status).toBe(400)
    expect((await como(eu, 'put', '/api/reservas/abc').send({})).status).toBe(400)
    expect((await como(eu, 'delete', '/api/reservas/abc')).status).toBe(404)
  })
})

describe('resumo do mês', () => {
  it('dá o acerto e a sobra do exemplo do planejamento', async () => {
    await lancarExemplo()
    await salario('dono', 400000)
    await salario('outra', 180000)
    await reserva('dono', 30000)

    const dono = await resumo('dono')
    const outra = await resumo('outra')

    for (const r of [dono, outra]) {
      expect(r.acerto).toMatchObject({ de: 'outra', para: 'dono', valor: 28500 })
      expect(r.saldo).toEqual({ de: 'outra', para: 'dono', falta: 28500, quitado: false })
    }
    expect(dono.acerto).toEqual(outra.acerto)
    expect(dono).toMatchObject({ salario: 400000, podeMarcarComoPago: true })
    expect(outra).toMatchObject({ salario: 180000, podeMarcarComoPago: false, reservas: [] })
    // Valores fixos: repetir a fórmula não pegaria um erro em minhaParte
    expect(dono).toMatchObject({ minhaParte: 216500, sobra: 153500 })
    expect(outra).toMatchObject({ minhaParte: 78500, sobra: 101500 })
  })

  it.each([
    ['dono', 'outra'],
    ['outra', 'dono'],
  ] as const)('não mostra o item só de %s para %s', async (eu, ela) => {
    const tipo = eu === 'dono' ? 'soDono' : 'soOutra'
    await gasto(eu, { descricao: 'Segredo', valor: 12345, divisao: { tipo } })

    const dela = await resumo(ela)
    expect(dela).toMatchObject({ minhaParte: 0, acerto: { valor: 0, itens: [] } })
    expect(JSON.stringify(dela)).not.toMatch(/Segredo|12345/)
    // Também fica fora do acerto de quem pagou, que só tem o que envolve os dois
    expect(await resumo(eu)).toMatchObject({ minhaParte: 12345, acerto: { itens: [] } })
  })

  it('gera as contas fixas pendentes antes de somar', async () => {
    await como('dono', 'post', '/api/contas-fixas').send({
      descricao: 'Aluguel',
      categoria: 'Moradia',
      formaPagamento: 'pix',
      valor: 100000,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
      diaVencimento: 10,
      mesInicio: MES,
    })
    expect((await resumo('outra')).acerto.valor).toBe(30000)
  })

  it('exige o mês', async () => {
    expect((await como('outra', 'get', '/api/resumo')).status).toBe(400)
  })
})

describe('pagamentos do acerto', () => {
  beforeEach(async () => {
    await gasto('dono') // a outra pessoa deve R$ 30,00
  })

  it('só quem recebe marca, em parte ou no todo, e só quem registrou desfaz', async () => {
    expect((await pagar('outra', 3000, 3000)).status).toBe(403)

    const parcial = await pagar('dono', 1000, 3000, { data: '2026-07-10' })
    expect(parcial.status).toBe(201)
    expect((await pagar('dono', 2000, 2000)).status).toBe(201)

    const r = await resumo('outra')
    expect(r.saldo).toEqual({ de: null, para: null, falta: 0, quitado: true })
    expect(r.pagamentos).toEqual([
      { id: parcial.body.id, de: 'outra', valor: 1000, data: '2026-07-10', podeDesfazer: false },
      { id: expect.any(Number), de: 'outra', valor: 2000, data: '2026-07-15', podeDesfazer: false },
    ])
    expect((await resumo('dono')).pagamentos[0].podeDesfazer).toBe(true)
    expect((await pagar('dono', 1, 1)).status).toBe(409)

    const caminho = `/api/acerto/pagamentos/${parcial.body.id}`
    expect((await como('outra', 'delete', caminho)).status).toBe(403)
    expect((await como('dono', 'delete', caminho)).status).toBe(204)
    expect((await como('dono', 'delete', caminho)).status).toBe(404)
    expect((await resumo('dono')).saldo.falta).toBe(1000)
  })

  it('recusa valor acima do que falta, data futura e tela desatualizada', async () => {
    expect((await pagar('dono', 3001, 3000)).status).toBe(400)
    expect((await pagar('dono', 0, 3000)).status).toBe(400)
    expect((await pagar('dono', 100, 3000, { data: '2026-07-16' })).status).toBe(400)
    expect((await pagar('dono', 3000, 2999)).status).toBe(409)
    expect(await banco.pagamentoAcerto.count()).toBe(0)
  })

  it('não registra em dobro quando os pedidos chegam juntos', async () => {
    const respostas = await Promise.all([1, 2, 3, 4, 5].map(() => pagar('dono', 1000, 3000)))
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409])
    expect((await resumo('dono')).saldo.falta).toBe(2000)
  })

  it('inverte quem deve se o acerto diminuir depois de pago', async () => {
    await pagar('dono', 3000, 3000)
    await banco.lancamento.deleteMany()

    const r = await resumo('outra')
    expect(r.acerto.valor).toBe(0)
    expect(r.saldo).toEqual({ de: 'dono', para: 'outra', falta: 3000, quitado: false })
    expect(r.podeMarcarComoPago).toBe(true)

    // A devolução é marcada por quem agora recebe, e só essa pessoa a desfaz
    expect((await pagar('dono', 3000, 3000)).status).toBe(403)
    const volta = await pagar('outra', 3000, 3000)
    expect(volta.status).toBe(201)
    expect((await resumo('dono')).saldo.quitado).toBe(true)
    const caminho = `/api/acerto/pagamentos/${volta.body.id}`
    expect((await como('dono', 'delete', caminho)).status).toBe(403)
    expect((await como('outra', 'delete', caminho)).status).toBe(204)
  })

  it('deixa só a diferença quando o acerto aumenta depois de pago', async () => {
    await pagar('dono', 3000, 3000)
    await gasto('dono')
    expect((await resumo('dono')).saldo).toMatchObject({ falta: 3000, quitado: false })
  })
})

describe('percentual do mês', () => {
  it('só o dono muda, e a outra pessoa vê', async () => {
    expect((await percentual('outra', MES, { percentualDono: 5000 })).status).toBe(403)
    expect((await percentual('dono', MES, { percentualDono: 5000 })).body).toEqual({
      mes: MES,
      percentualDono: 5000,
      podeEditar: true,
    })
    expect((await como('outra', 'get', `/api/percentual?mes=${MES}`)).body).toEqual({
      mes: MES,
      percentualDono: 5000,
      podeEditar: false,
    })
    expect((await como('dono', 'get', `/api/percentual?mes=${MES}`)).body.podeEditar).toBe(true)
  })

  it('recusa corpo inválido', async () => {
    for (const corpo of [
      {},
      { percentualDono: 10001 },
      { percentualDono: 70.5 },
      { percentualDono: 5000, outroCampo: true },
    ]) {
      expect((await percentual('dono', MES, corpo)).status).toBe(400)
    }
  })

  it('não calcula pelos salários', async () => {
    await salario('dono', 400000)
    await salario('outra', 123456)
    expect((await percentual('dono', MES, { porSalarios: true })).status).toBe(400)
    expect(await percentualDe(MES)).toBe(7000)
  })

  it('mudar um mês passado não muda os meses seguintes', async () => {
    await percentual('dono', '2026-03', { percentualDono: 6000 })

    expect(await percentualDe('2026-02')).toBe(7000)
    expect(await percentualDe('2026-03')).toBe(6000)
    for (const mes of ['2026-04', '2026-05', MES, '2026-09']) {
      expect(await percentualDe(mes)).toBe(7000)
    }
  })

  it('mudar o mês atual vale dali em diante, sem mudar os anteriores', async () => {
    await gasto('dono', { data: '2026-05-05' })
    await percentual('dono', MES, { percentualDono: 5000 })

    expect(await percentualDe('2026-05')).toBe(7000)
    expect(await percentualDe('2026-06')).toBe(7000)
    expect(await percentualDe(MES)).toBe(5000)
    expect(await percentualDe('2026-08')).toBe(5000)
    expect((await resumo('outra', '2026-05')).acerto.valor).toBe(3000)
  })

  it('mantém os meses de contas fixas ainda não geradas com o valor antigo', async () => {
    await como('dono', 'post', '/api/contas-fixas').send({
      descricao: 'Aluguel',
      categoria: 'Moradia',
      formaPagamento: 'pix',
      valor: 100000,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
      diaVencimento: 10,
      mesInicio: '2026-05',
    })
    await percentual('dono', '2026-05', { percentualDono: 5000 })

    expect((await resumo('outra', '2026-05')).acerto.valor).toBe(50000)
    expect((await resumo('outra', '2026-06')).acerto.valor).toBe(30000)
    expect((await resumo('outra', MES)).acerto.valor).toBe(30000)
  })
})
