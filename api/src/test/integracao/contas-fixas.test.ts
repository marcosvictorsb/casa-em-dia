import '@configs/env'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { criarApp } from '../../app'
import type { Banco } from '@infra/database/banco'
import { diaNoMes, mesEmSaoPaulo } from '@shared/mes'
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

interface Conta {
  id: number
  valor: number
  ativa: boolean
  podeEditar: boolean
  minhaParte: number
}

interface Lancamento {
  id: number
  data: string
  mes: string
  descricao: string
  valor: number
  contaFixa: boolean
  podeEditar: boolean
}

let banco: Banco
let app: ReturnType<typeof criarApp>
let instante: Date
const cookies = { dono: '', outra: '' }

const hojeE = (dia: string) => {
  instante = new Date(`${dia}T12:00:00-03:00`)
}

const como = (quem: Eu, metodo: Metodo, caminho: string) =>
  request(app)[metodo](caminho).set('Cookie', cookies[quem]).set('Origin', ORIGEM)

const conta = (extra: object = {}) => ({
  descricao: 'Aluguel',
  categoria: 'Moradia',
  formaPagamento: 'pix',
  valor: 100000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  diaVencimento: 10,
  mesInicio: '2026-05',
  ...extra,
})

const criar = async (quem: Eu, extra: object = {}) => {
  const resposta = await como(quem, 'post', '/api/contas-fixas').send(
    conta({ pagoPor: quem, ...extra }),
  )
  expect(resposta.status).toBe(201)
  return resposta.body as Conta
}

const contas = async (quem: Eu) => {
  const resposta = await como(quem, 'get', '/api/contas-fixas')
  expect(resposta.status).toBe(200)
  return resposta.body as {
    mes: string
    percentualDono: number
    totais: { valor: number; minhaParte: number }
    contas: Conta[]
  }
}

const lancamentos = async (quem: Eu, mes: string) => {
  const resposta = await como(quem, 'get', `/api/lancamentos?mes=${mes}`)
  expect(resposta.status).toBe(200)
  return resposta.body.lancamentos as Lancamento[]
}

const gerados = async () =>
  (await banco.lancamento.findMany({ orderBy: [{ mes: 'asc' }, { id: 'asc' }] })).map((l) => l.mes)

const ativar = (quem: Eu, id: number, ativa: boolean) =>
  como(quem, 'put', `/api/contas-fixas/${id}/ativa`).send({ ativa })

const soDe = (quem: Eu) => ({ tipo: quem === 'dono' ? 'soDono' : 'soOutra' })

const casaId = async () => (await banco.casa.findFirstOrThrow()).id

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

const limpar = async () => {
  await banco.lancamento.deleteMany()
  await banco.contaFixaMes.deleteMany()
  await banco.contaFixa.deleteMany()
  await banco.percentual.deleteMany()
  await banco.renda.deleteMany()
  await banco.pagamentoAcerto.deleteMany()
}

beforeEach(async () => {
  await limpar()
  hojeE('2026-07-15')
})

afterAll(async () => {
  if (banco) await limpar()
  await banco?.$disconnect()
})

describe('mês e dia', () => {
  it('usa o mês de São Paulo, não o de UTC', () => {
    expect(mesEmSaoPaulo(new Date('2027-01-01T02:59:00Z'))).toBe('2026-12')
    expect(mesEmSaoPaulo(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01')
  })

  it('limita o vencimento ao último dia do mês', () => {
    const dia = (mes: string, d: number) => diaNoMes(mes, d).toISOString().slice(0, 10)
    expect([dia('2026-02', 31), dia('2028-02', 30), dia('2026-04', 31), dia('2026-05', 31)]).toEqual(
      ['2026-02-28', '2028-02-29', '2026-04-30', '2026-05-31'],
    )
  })
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('contas fixas: %s', (eu, ela) => {
  const minha = eu === 'dono' ? 70000 : 30000

  it('gera do mês de início até o atual, sem meses futuros', async () => {
    const criada = await criar(eu)
    expect(criada).toEqual({
      ...conta({ pagoPor: eu }),
      id: expect.any(Number),
      ativa: true,
      podeEditar: true,
      minhaParte: minha,
    })

    expect(await lancamentos(ela, '2026-08')).toMatchObject([{ previsto: true }])
    // O mês futuro não gera nada: a geração vem ao consultar até o atual
    expect(await gerados()).toEqual([])
    await contas(ela)
    expect(await gerados()).toEqual(['2026-05', '2026-06', '2026-07'])
    expect(await lancamentos(ela, '2026-05')).toEqual([
      {
        id: expect.any(Number),
        data: '2026-05-10',
        mes: '2026-05',
        descricao: 'Aluguel',
        categoria: 'Moradia',
        formaPagamento: 'pix',
        valor: 100000,
        pagoPor: eu,
        divisao: { tipo: 'proporcional' },
        contaFixa: true,
        previsto: false,
        podeEditar: false,
        parcela: null,
        podeVirarContaFixa: false,
      },
    ])
    expect((await banco.percentual.findMany()).map((p) => p.mes).sort()).toEqual([
      '2026-05',
      '2026-06',
      '2026-07',
    ])
  })

  it('o mês novo já traz a conta, uma vez só', async () => {
    await criar(eu, { mesInicio: '2026-07' })
    await contas(eu)
    hojeE('2026-08-01')
    await contas(ela)
    await lancamentos(eu, '2026-08')
    await contas(eu)
    expect(await gerados()).toEqual(['2026-07', '2026-08'])
  })

  it('não gera conta que só começa no futuro', async () => {
    await criar(eu, { mesInicio: '2026-08' })
    const lista = await contas(eu)
    expect(lista.contas).toHaveLength(1)
    expect(lista.totais).toEqual({ valor: 0, minhaParte: 0 })
    expect(await gerados()).toEqual([])
  })

  it('não duplica com pedidos ao mesmo tempo', async () => {
    for (let rodada = 0; rodada < 5; rodada++) {
      await limpar()
      for (const descricao of ['Aluguel', 'Luz', 'Internet']) {
        await criar(eu, { descricao, mesInicio: '2026-01' })
        await criar(ela, { descricao, mesInicio: '2026-03' })
      }
      const respostas = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          como(
            i % 2 ? eu : ela,
            'get',
            i % 3 ? '/api/lancamentos?mes=2026-07' : '/api/contas-fixas',
          ),
        ),
      )
      expect(respostas.map((r) => r.status)).toEqual(Array(12).fill(200))
      expect(await banco.lancamento.count()).toBe(3 * 7 + 3 * 5)
    }
  }, 60_000)

  it('lançamento excluído não volta', async () => {
    await criar(eu, { mesInicio: '2026-07' })
    const [gerado] = await lancamentos(eu, '2026-07')
    expect((await como(eu, 'delete', `/api/lancamentos/${gerado!.id}`)).status).toBe(204)
    expect(await lancamentos(eu, '2026-07')).toEqual([])
    await contas(ela)
    expect(await gerados()).toEqual([])
  })

  it('lançamento excluído em lote não volta', async () => {
    await criar(eu, { mesInicio: '2026-06' })
    const ids = [
      (await lancamentos(eu, '2026-06'))[0]!.id,
      (await lancamentos(eu, '2026-07'))[0]!.id,
    ]
    const exclusao = await como(eu, 'post', '/api/lancamentos/excluir').send({ ids })
    expect(exclusao.body).toEqual({ excluidos: 2 })
    expect(await lancamentos(eu, '2026-07')).toEqual([])
    await contas(ela)
    expect(await gerados()).toEqual([])
  })

  it('ajustar o mês não muda o cadastro, e mudar o cadastro não muda o gerado', async () => {
    const { id } = await criar(eu, { mesInicio: '2026-07' })
    const [gerado] = await lancamentos(eu, '2026-07')
    const ajuste = await como(eu, 'put', `/api/lancamentos/${gerado!.id}`).send({
      ...conta({ pagoPor: eu, valor: 123456 }),
      data: '2026-07-20',
    })
    expect(ajuste.body).toMatchObject({ valor: 123456, contaFixa: true })
    expect((await contas(eu)).contas[0]!.valor).toBe(100000)

    const edicao = await como(eu, 'put', `/api/contas-fixas/${id}`).send(
      conta({ pagoPor: eu, valor: 200000, mesInicio: '2026-07', ativa: false }),
    )
    expect(edicao.status).toBe(200)
    expect(edicao.body).toMatchObject({ valor: 200000, ativa: true })
    hojeE('2026-08-02')
    expect((await lancamentos(eu, '2026-07'))[0]!.valor).toBe(123456)
    expect((await lancamentos(eu, '2026-08'))[0]!.valor).toBe(200000)
    expect(await gerados()).toEqual(['2026-07', '2026-08'])
  })

  it('ao editar, gera antes com os valores antigos o que já venceu', async () => {
    const { id } = await criar(eu, { mesInicio: '2026-07' })
    await como(eu, 'put', `/api/contas-fixas/${id}`).send(
      conta({ pagoPor: eu, valor: 5000, mesInicio: '2026-07' }),
    )
    expect((await lancamentos(eu, '2026-07'))[0]!.valor).toBe(100000)
  })

  it('antecipar o mês de início gera os meses que faltam', async () => {
    const { id } = await criar(eu, { mesInicio: '2026-07' })
    await contas(eu)
    await como(eu, 'put', `/api/contas-fixas/${id}`).send(conta({ pagoPor: eu }))
    await contas(eu)
    expect(await gerados()).toEqual(['2026-05', '2026-06', '2026-07'])
  })

  it('desativar mantém o histórico e reativar não gera o que ficou para trás', async () => {
    const { id } = await criar(eu)
    hojeE('2026-06-05')
    const desativada = await ativar(eu, id, false)
    expect(desativada.body).toMatchObject({ ativa: false })
    expect(await gerados()).toEqual(['2026-05', '2026-06'])

    hojeE('2026-09-05')
    const parada = await contas(eu)
    expect(parada.totais).toEqual({ valor: 0, minhaParte: 0 })
    expect(await gerados()).toEqual(['2026-05', '2026-06'])

    expect((await ativar(eu, id, true)).body).toMatchObject({ ativa: true })
    expect((await ativar(eu, id, true)).status).toBe(200)
    await contas(ela)
    expect(await gerados()).toEqual(['2026-05', '2026-06', '2026-09'])
    hojeE('2026-10-01')
    await contas(ela)
    expect(await gerados()).toEqual(['2026-05', '2026-06', '2026-09', '2026-10'])
  })

  it('soma o total do mês e a parte de quem está logado', async () => {
    await criar(eu, { valor: 100001 })
    await criar(ela, { valor: 5000, divisao: { tipo: 'meio' } })
    await criar(ela, { valor: 999, divisao: soDe(ela) })
    const desativada = await criar(eu, { valor: 7000 })
    await ativar(eu, desativada.id, false)
    const casa = await casaId()
    await banco.percentual.upsert({
      where: { casaId_mes: { casaId: casa, mes: '2026-07' } },
      create: { casaId: casa, mes: '2026-07', percentualDono: 6000 },
      update: { percentualDono: 6000 },
    })

    const lista = await contas(eu)
    expect(lista).toMatchObject({ mes: '2026-07', percentualDono: 6000 })
    // Parte da outra arredondada: 40% de 1000,01 = 400,00
    expect(lista.totais).toEqual({
      valor: 105001,
      minhaParte: (eu === 'dono' ? 60001 : 40000) + 2500,
    })
    expect(lista.contas).toHaveLength(3)
  })

  it('não mostra nem deixa alterar conta privada da outra pessoa: 404', async () => {
    const privadas = [
      (await criar(ela, { divisao: soDe(ela) })).id,
      (
        await criar(ela, {
          divisao: {
            tipo: 'personalizado',
            parteDono: ela === 'dono' ? 100000 : 0,
            parteOutra: ela === 'outra' ? 100000 : 0,
          },
        })
      ).id,
    ]
    expect((await contas(eu)).contas).toEqual([])
    // Os lançamentos gerados também não aparecem
    expect(await lancamentos(eu, '2026-07')).toEqual([])
    expect(await lancamentos(ela, '2026-07')).toHaveLength(2)

    for (const id of [...privadas, 999999, 'abc', -1]) {
      for (const caminho of [`/api/contas-fixas/${id}`, `/api/contas-fixas/${id}/ativa`]) {
        for (const corpo of [conta({ pagoPor: eu }), { ativa: false }, {}]) {
          const resposta = await como(eu, 'put', caminho).send(corpo)
          expect(resposta.status).toBe(404)
          expect(resposta.body).toEqual({ erro: 'Conta fixa não encontrada' })
        }
      }
    }
    expect((await contas(ela)).contas.map((c) => c.ativa)).toEqual([true, true])
  })

  it('não altera nem desativa o que a outra pessoa paga: 403', async () => {
    const { id } = await criar(ela)
    expect((await contas(eu)).contas).toMatchObject([{ id, podeEditar: false }])
    const antes = await banco.contaFixa.findUnique({ where: { id } })
    const edicao = await como(eu, 'put', `/api/contas-fixas/${id}`).send(conta({ pagoPor: eu }))
    expect([edicao.status, (await ativar(eu, id, false)).status]).toEqual([403, 403])
    expect(await banco.contaFixa.findUnique({ where: { id } })).toEqual(antes)
  })

  it('cadastra conta paga pela outra pessoa só se tiver parte', async () => {
    const criada = await como(eu, 'post', '/api/contas-fixas').send(conta({ pagoPor: ela }))
    expect(criada.status).toBe(201)
    expect(criada.body).toMatchObject({ pagoPor: ela, podeEditar: false })

    const recusada = await como(eu, 'post', '/api/contas-fixas').send(
      conta({ pagoPor: ela, divisao: soDe(ela) }),
    )
    expect(recusada.status).toBe(400)
    // Com 0% para mim no mês atual, o proporcional também me deixaria sem ver
    await banco.percentual.create({
      data: {
        casaId: await casaId(),
        mes: '2026-07',
        percentualDono: eu === 'dono' ? 0 : 10000,
      },
    })
    const semParte = await como(eu, 'post', '/api/contas-fixas').send(conta({ pagoPor: ela }))
    expect(semParte.status).toBe(400)
    expect((await contas(eu)).contas).toEqual([])
  })
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('previsão de meses futuros: %s', (eu, ela) => {
  const FUTURO = '2026-09'
  const minha = eu === 'dono' ? 70000 : 30000

  const doMes = async (quem: Eu, mes = FUTURO) =>
    (await como(quem, 'get', `/api/lancamentos?mes=${mes}`)).body
  const resumo = async (quem: Eu, mes = FUTURO) => {
    const resposta = await como(quem, 'get', `/api/resumo?mes=${mes}`)
    expect(resposta.status).toBe(200)
    return resposta.body
  }
  const gravado = async () => ({
    contas: await banco.contaFixa.findMany({ orderBy: { id: 'asc' } }),
    lancamentos: await banco.lancamento.findMany({ orderBy: { id: 'asc' } }),
    meses: await banco.contaFixaMes.findMany({ orderBy: [{ contaFixaId: 'asc' }, { mes: 'asc' }] }),
    percentuais: await banco.percentual.findMany({ orderBy: { mes: 'asc' } }),
    pagamentos: await banco.pagamentoAcerto.findMany(),
  })
  const pagar = (quem: Eu, mes: string) =>
    como(quem, 'post', '/api/acerto/pagamentos').send({ mes, valor: 1, faltaVista: 1 })

  it('mostra a conta como prevista, sem permitir alterar', async () => {
    const { id } = await criar(eu, { mesInicio: FUTURO })
    for (const quem of [eu, ela]) {
      expect(await doMes(quem)).toEqual({
        mes: FUTURO,
        percentualDono: 7000,
        previsao: true,
        lancamentos: [
          {
            id: `previsto-${id}`,
            data: '2026-09-10',
            mes: FUTURO,
            descricao: 'Aluguel',
            categoria: 'Moradia',
            formaPagamento: 'pix',
            valor: 100000,
            pagoPor: eu,
            divisao: { tipo: 'proporcional' },
            contaFixa: true,
            previsto: true,
            podeEditar: false,
            parcela: null,
            podeVirarContaFixa: false,
          },
        ],
      })
      expect((await como(quem, 'delete', `/api/lancamentos/previsto-${id}`)).status).toBe(404)
      const edicao = await como(quem, 'put', `/api/lancamentos/previsto-${id}`).send({})
      expect(edicao.status).toBe(404)
    }
    // Antes do mês de início, nada
    expect((await doMes(eu, '2026-08')).lancamentos).toEqual([])
  })

  it('consultar não grava nada', async () => {
    // Conta com meses já vencidos e ainda não gerados
    await criar(eu)
    await criar(ela, { mesInicio: FUTURO })
    const antes = await gravado()
    for (const quem of [eu, ela]) {
      for (const mes of ['2026-08', FUTURO, '2028-02']) {
        await doMes(quem, mes)
        await resumo(quem, mes)
        expect((await pagar(quem, mes)).status).toBe(409)
      }
    }
    expect(await gravado()).toEqual(antes)
  })

  it('soma os previstos e os gastos reais no resumo, sem permitir pagar', async () => {
    await criar(eu)
    const real = await como(ela, 'post', '/api/lancamentos').send({
      ...conta({ pagoPor: ela, descricao: 'Mercado', valor: 10000 }),
      data: '2026-09-05',
    })
    expect(real.status).toBe(201)
    await como(eu, 'put', `/api/rendas/${FUTURO}`).send({ valorCentavos: 400000 })

    const parteNoMercado = eu === 'dono' ? 7000 : 3000
    const meu = await resumo(eu)
    expect(meu).toMatchObject({
      previsao: true,
      podeMarcarComoPago: false,
      minhaParte: minha + parteNoMercado,
      sobra: 400000 - minha - parteNoMercado,
    })
    const dela = await resumo(ela)
    expect(dela).toMatchObject({ previsao: true, podeMarcarComoPago: false, sobra: null })
    expect(dela.acerto).toEqual(meu.acerto)
    // O que ela deve do aluguel menos o que eu devo do mercado
    expect(meu.acerto).toMatchObject({
      de: ela,
      para: eu,
      valor: 100000 - minha - parteNoMercado,
      itens: [
        { descricao: 'Mercado', previsto: false },
        { descricao: 'Aluguel', previsto: true },
      ],
    })

    const recusado = await pagar(eu, FUTURO)
    expect(recusado.status).toBe(409)
    expect(recusado.body.erro).toMatch(/previsão/)
    expect(await resumo(eu, '2026-07')).toMatchObject({ previsao: false })
  })

  it('não mostra a conta privada da outra pessoa', async () => {
    const parte = (quem: Eu) => ({
      tipo: 'personalizado',
      parteDono: quem === 'dono' ? 12345 : 0,
      parteOutra: quem === 'outra' ? 12345 : 0,
    })
    await criar(ela, { descricao: 'Segredo', valor: 12345, divisao: soDe(ela) })
    await criar(ela, { descricao: 'Segredo', valor: 12345, divisao: parte(ela) })

    expect((await doMes(eu)).lancamentos).toEqual([])
    const meu = await resumo(eu)
    expect(meu).toMatchObject({ minhaParte: 0, acerto: { valor: 0, itens: [] } })
    expect(JSON.stringify(meu)).not.toMatch(/Segredo|12345/)
    expect((await doMes(ela)).lancamentos).toHaveLength(2)
    expect(await resumo(ela)).toMatchObject({ minhaParte: 24690 })
  })

  it('usa o percentual herdado e esconde o proporcional de quem fica com 0%', async () => {
    await criar(ela)
    await banco.percentual.create({
      data: { casaId: await casaId(), mes: '2026-08', percentualDono: eu === 'dono' ? 0 : 10000 },
    })
    expect((await doMes(eu)).lancamentos).toEqual([])
    expect((await doMes(ela)).lancamentos).toHaveLength(1)
    expect(await resumo(ela)).toMatchObject({ minhaParte: 100000 })
    // O mês anterior à mudança continua como estava
    expect((await doMes(eu, '2026-07')).lancamentos).toHaveLength(1)
  })

  it('limita o dia ao fim do mês', async () => {
    await criar(eu, { diaVencimento: 31 })
    expect((await doMes(ela, '2027-02')).lancamentos).toMatchObject([{ data: '2027-02-28' }])
  })

  it('não prevê conta desativada nem mês já registrado', async () => {
    const { id } = await criar(eu)
    const desativada = await criar(eu, { descricao: 'Luz' })
    await ativar(eu, desativada.id, false)
    await banco.contaFixaMes.create({
      data: { casaId: await casaId(), contaFixaId: id, mes: FUTURO },
    })
    expect((await doMes(ela)).lancamentos).toEqual([])
    expect((await doMes(ela, '2026-10')).lancamentos).toMatchObject([{ id: `previsto-${id}` }])
  })

  it('quando o mês chega, gera o lançamento uma vez só', async () => {
    await criar(eu, { mesInicio: FUTURO })
    await resumo(ela)
    hojeE('2026-09-01')
    for (const quem of [eu, ela]) {
      expect(await doMes(quem)).toMatchObject({
        previsao: false,
        lancamentos: [{ id: expect.any(Number), previsto: false }],
      })
      expect(await resumo(quem)).toMatchObject({ previsao: false })
    }
    expect(await gerados()).toEqual([FUTURO])
  })
})

describe('validação e proteção', () => {
  it.each([
    { valor: 0 },
    { valor: 10.5 },
    { descricao: ' ' },
    { categoria: 'Inventada' },
    { formaPagamento: 'cheque' },
    { diaVencimento: 0 },
    { diaVencimento: 32 },
    { diaVencimento: undefined },
    { mesInicio: '2026-13' },
    { mesInicio: undefined },
    { divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } },
  ])('recusa %j', async (extra) => {
    const resposta = await como('dono', 'post', '/api/contas-fixas').send(conta(extra))
    expect(resposta.status).toBe(400)
    expect(await banco.contaFixa.count()).toBe(0)
  })

  it('exige login e origem', async () => {
    const { id } = await criar('dono')
    for (const [metodo, caminho] of [
      ['get', '/api/contas-fixas'],
      ['post', '/api/contas-fixas'],
      ['put', `/api/contas-fixas/${id}`],
      ['put', `/api/contas-fixas/${id}/ativa`],
    ] as const) {
      expect((await request(app)[metodo](caminho).set('Origin', ORIGEM)).status).toBe(401)
      if (metodo === 'get') continue
      const pedido = request(app)[metodo](caminho)
      const resposta = await pedido
        .set('Cookie', cookies.dono)
        .set('Origin', 'http://mal.example')
        .send(conta())
      expect(resposta.status).toBe(403)
    }
    expect(await gerados()).toEqual([])
  })
})

describe('limite do mês de início', () => {
  it('aceita até 24 meses atrás e recusa antes disso, ao criar e ao editar', async () => {
    hojeE('2026-12-15')
    const antigo = conta({ mesInicio: '2024-11' })
    const recusada = await como('dono', 'post', '/api/contas-fixas').send(antigo)
    expect(recusada.status).toBe(400)
    expect(recusada.body.campos).toEqual(['mesInicio'])

    const { id } = await criar('dono', { mesInicio: '2024-12' })
    const editada = await como('dono', 'put', `/api/contas-fixas/${id}`).send(antigo)
    expect(editada.status).toBe(400)

    // Um mês depois, o início já gravado continua valendo na edição
    hojeE('2027-01-15')
    const mantida = conta({ mesInicio: '2024-12', valor: 90000 })
    expect((await como('dono', 'put', `/api/contas-fixas/${id}`).send(mantida)).status).toBe(200)
  })
})
