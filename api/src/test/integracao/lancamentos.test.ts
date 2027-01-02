import '@configs/env'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarApp } from '../../app'
import type { Banco } from '@infra/database/banco'
import type { Prisma } from '../../gerado/prisma/client'
import { CATEGORIAS } from '@shared/opcoes'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories'

const ORIGEM = 'http://localhost:5173'
const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'
const MES = '2026-05'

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

let banco: Banco
let app: ReturnType<typeof criarApp>
const cookies = { dono: '', outra: '' }

const como = (quem: Eu, metodo: Metodo, caminho: string) =>
  request(app)[metodo](caminho).set('Cookie', cookies[quem]).set('Origin', ORIGEM)

const gasto = (extra: object = {}) => ({
  data: `${MES}-10`,
  descricao: 'Mercado',
  categoria: 'Supermercado',
  formaPagamento: 'pix',
  valor: 10000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  ...extra,
})

const criar = (quem: Eu, extra: object = {}) =>
  como(quem, 'post', '/api/lancamentos').send(gasto({ pagoPor: quem, ...extra }))

const listar = async (quem: Eu, mes = MES) => {
  const resposta = await como(quem, 'get', `/api/lancamentos?mes=${mes}`)
  expect(resposta.status).toBe(200)
  return resposta.body as {
    mes: string
    percentualDono: number
    lancamentos: { id: number; descricao: string; podeEditar: boolean }[]
  }
}

const soDe = (quem: Eu) => ({ tipo: quem === 'dono' ? 'soDono' : 'soOutra' })
const partes = (quem: Eu, minha: number, dela: number) => ({
  tipo: 'personalizado',
  parteDono: quem === 'dono' ? minha : dela,
  parteOutra: quem === 'dono' ? dela : minha,
})

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await esvaziar(banco)
  await criarCasaComUsuarios(banco, ambiente)
  app = criarApp({ banco, segredoJwt: SEGREDO, origens: [ORIGEM], producao: false })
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
  await banco.lancamento.deleteMany()
  await banco.percentual.deleteMany()
})

afterAll(async () => {
  await banco?.$disconnect()
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('lançamentos: %s', (eu, ela) => {
  it('cria um gasto dividido, que aparece para a outra pessoa sem poder editar', async () => {
    const resposta = await criar(eu)
    expect(resposta.status).toBe(201)
    const esperado = {
      id: expect.any(Number),
      data: `${MES}-10`,
      mes: MES,
      descricao: 'Mercado',
      categoria: 'Supermercado',
      formaPagamento: 'pix',
      valor: 10000,
      pagoPor: eu,
      divisao: { tipo: 'proporcional' },
      contaFixa: false,
      previsto: false,
    }
    expect(resposta.body).toEqual({ ...esperado, podeEditar: true })
    expect((await listar(eu)).lancamentos).toEqual([
      { ...esperado, parcela: null, podeEditar: true, podeVirarContaFixa: true },
    ])
    expect((await listar(ela)).lancamentos).toEqual([
      { ...esperado, parcela: null, podeEditar: false, podeVirarContaFixa: false },
    ])
  })

  it('edita e exclui o que pagou', async () => {
    const { id } = (await criar(eu, { divisao: partes(eu, 6000, 4000) })).body
    const editado = await como(eu, 'put', `/api/lancamentos/${id}`).send(
      gasto({
        pagoPor: eu,
        descricao: 'Editado',
        formaPagamento: 'descontoEmFolha',
        valor: -500,
        mes: '2026-06',
        divisao: { tipo: 'meio' },
      }),
    )
    expect(editado.status).toBe(200)
    expect(editado.body).toMatchObject({
      id,
      descricao: 'Editado',
      formaPagamento: 'descontoEmFolha',
      valor: -500,
      mes: '2026-06',
      divisao: { tipo: 'meio' },
    })
    const salvo = await banco.lancamento.findUniqueOrThrow({ where: { id } })
    expect([salvo.parteDonoCentavos, salvo.parteOutraCentavos]).toEqual([null, null])

    expect((await como(eu, 'delete', `/api/lancamentos/${id}`)).status).toBe(204)
    expect(await banco.lancamento.count()).toBe(0)
    expect((await como(eu, 'delete', `/api/lancamentos/${id}`)).status).toBe(404)
  })

  it('não edita nem exclui o que a outra pessoa pagou: 403', async () => {
    const { id } = (await criar(ela)).body
    const antes = await banco.lancamento.findUnique({ where: { id } })
    const edicao = await como(eu, 'put', `/api/lancamentos/${id}`).send(gasto({ pagoPor: eu }))
    const exclusao = await como(eu, 'delete', `/api/lancamentos/${id}`)
    expect([edicao.status, exclusao.status]).toEqual([403, 403])
    expect(await banco.lancamento.findUnique({ where: { id } })).toEqual(antes)
  })

  it('não distingue gasto privado da outra pessoa de um que não existe: 404', async () => {
    const privados = [
      (await criar(ela, { divisao: soDe(ela) })).body.id,
      (await criar(ela, { divisao: partes(ela, 10000, 0) })).body.id,
    ]
    for (const id of [...privados, 999999, 'abc', '99999999999', -1]) {
      for (const metodo of ['put', 'delete'] as const) {
        // O corpo inválido não pode revelar nada antes da permissão
        for (const corpo of [gasto({ pagoPor: eu }), {}]) {
          const resposta = await como(eu, metodo, `/api/lancamentos/${id}`).send(corpo)
          expect(resposta.status).toBe(404)
          expect(resposta.body).toEqual({ erro: 'Lançamento não encontrado' })
        }
      }
    }
    expect((await listar(eu)).lancamentos).toEqual([])
    expect(await banco.lancamento.count()).toBe(2)
  })

  const excluir = (ids: unknown) => como(eu, 'post', '/api/lancamentos/excluir').send({ ids })

  it('exclui em lote só os escolhidos, contando os repetidos uma vez', async () => {
    const primeiro = (await criar(eu)).body.id
    const segundo = (await criar(eu, { divisao: soDe(eu), mes: '2026-06' })).body.id
    const fica = (await criar(eu)).body.id
    const dela = (await criar(ela)).body.id

    const resposta = await excluir([primeiro, segundo, primeiro])
    expect(resposta.status).toBe(200)
    expect(resposta.body).toEqual({ excluidos: 2 })
    expect((await banco.lancamento.findMany()).map(({ id }) => id).sort()).toEqual(
      [fica, dela].sort(),
    )
  })

  it('não exclui nada em lote se algum for pago pela outra pessoa: 403', async () => {
    const meu = (await criar(eu)).body.id
    // Visível por ser dividido, e o que registrei em nome da outra pessoa
    const dividido = (await criar(ela)).body.id
    const registrado = (await criar(eu, { pagoPor: ela, divisao: { tipo: 'meio' } })).body.id
    for (const id of [dividido, registrado]) {
      const resposta = await excluir([meu, id])
      expect(resposta.status).toBe(403)
      expect(resposta.body).toEqual({ erro: 'Somente quem pagou pode editar ou excluir' })
    }
    expect(await banco.lancamento.count()).toBe(3)
  })

  it('não exclui nada em lote se algum não for visível: 404', async () => {
    const meu = (await criar(eu)).body.id
    const dividido = (await criar(ela)).body.id
    const privados = [
      (await criar(ela, { divisao: soDe(ela) })).body.id,
      (await criar(ela, { divisao: partes(ela, 10000, 0) })).body.id,
    ]
    for (const id of [...privados, 999999]) {
      // O 404 vale mesmo com um visível de outra pessoa no lote
      for (const ids of [[meu, id], [meu, dividido, id], [id]]) {
        const resposta = await excluir(ids)
        expect(resposta.status).toBe(404)
        expect(resposta.body).toEqual({ erro: 'Lançamento não encontrado' })
      }
    }
    expect(await banco.lancamento.count()).toBe(4)
  })

  it('não exclui em lote lançamento de outra casa: 404', async () => {
    const casa = await banco.casa.create({ data: { nome: 'Outra casa de teste' } })
    const estranho = await banco.usuario.create({
      data: {
        casaId: casa.id,
        papel: eu === 'dono' ? 'DONO' : 'OUTRA',
        nome: 'Caio Teste',
        email: 'caio@example.com',
        senhaHash: 'sem-login',
      },
    })
    const alheio = await banco.lancamento.create({
      data: {
        casaId: casa.id,
        pagoPorId: estranho.id,
        data: new Date(`${MES}-10`),
        mes: MES,
        descricao: 'De outra casa',
        categoria: 'Supermercado',
        formaPagamento: 'PIX',
        valorCentavos: 100,
        divisao: 'MEIO',
      },
    })
    const meu = (await criar(eu)).body.id

    const resposta = await excluir([meu, alheio.id])
    expect(resposta.status).toBe(404)
    expect(await banco.lancamento.count()).toBe(2)

    await banco.lancamento.delete({ where: { id: alheio.id } })
    await banco.usuario.delete({ where: { id: estranho.id } })
    await banco.casa.delete({ where: { id: casa.id } })
  })

  it('não exclui nada se um item mudar depois da conferência', async () => {
    const ids = [(await criar(eu)).body.id, (await criar(eu)).body.id]
    const outra = await banco.usuario.findFirstOrThrow({
      where: { papel: ela === 'dono' ? 'DONO' : 'OUTRA' },
    })
    const original = banco.$transaction.bind(banco)
    // Troca o pagador de um item entre a leitura e a exclusão
    const espiao = vi.spyOn(banco, '$transaction').mockImplementationOnce(((
      executar: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) =>
      original(async (tx) => {
        const apagar = tx.lancamento.deleteMany.bind(tx.lancamento)
        vi.spyOn(tx.lancamento, 'deleteMany').mockImplementationOnce((async (
          args: Prisma.LancamentoDeleteManyArgs,
        ) => {
          await banco.lancamento.update({ where: { id: ids[1] }, data: { pagoPorId: outra.id } })
          return apagar(args)
        }) as never)
        return executar(tx)
      })) as never)

    expect((await excluir(ids)).status).toBe(404)
    expect(await banco.lancamento.count()).toBe(2)
    espiao.mockRestore()
  })

  it('aceita até 2000 ids e recusa lista inválida', async () => {
    const meu = (await criar(eu)).body.id
    const muitos = Array.from({ length: 2001 }, (_, i) => i + 1)
    for (const ids of [
      undefined,
      [],
      muitos,
      meu,
      [meu, 0],
      [meu, -1],
      [meu, 1.5],
      [meu, String(meu)],
      [meu, null],
      [meu, 2_147_483_648],
    ]) {
      const resposta = await excluir(ids)
      expect(resposta.status).toBe(400)
      expect(resposta.body.erro).toEqual(expect.any(String))
    }
    expect(await banco.lancamento.count()).toBe(1)

    await banco.lancamento.deleteMany()
    const base = await banco.usuario.findFirstOrThrow({
      where: { papel: eu === 'dono' ? 'DONO' : 'OUTRA' },
    })
    await banco.lancamento.createMany({
      data: Array.from({ length: 2000 }, () => ({
        casaId: base.casaId,
        pagoPorId: base.id,
        data: new Date(`${MES}-10`),
        mes: MES,
        descricao: 'Em lote',
        categoria: 'Supermercado',
        formaPagamento: 'PIX' as const,
        valorCentavos: 100,
        divisao: 'MEIO' as const,
      })),
    })
    const ids = (await banco.lancamento.findMany({ select: { id: true } })).map(({ id }) => id)
    const resposta = await excluir([...ids, ids[0]])
    expect(resposta.body).toEqual({ excluidos: 2000 })
    expect(await banco.lancamento.count()).toBe(0)
  }, 30_000)

  it('registra gasto pago pela outra pessoa só se tiver parte nele', async () => {
    const criado = await criar(eu, { pagoPor: ela, divisao: { tipo: 'meio' } })
    expect(criado.status).toBe(201)
    expect(criado.body).toMatchObject({ pagoPor: ela, podeEditar: false })
    // Depois de criado, só quem pagou altera
    const { id } = criado.body
    expect((await como(eu, 'delete', `/api/lancamentos/${id}`)).status).toBe(403)
    expect((await como(ela, 'delete', `/api/lancamentos/${id}`)).status).toBe(204)

    for (const divisao of [soDe(ela), partes(eu, 0, 10000)]) {
      expect((await criar(eu, { pagoPor: ela, divisao })).status).toBe(400)
    }
    // Com 0% para mim no mês, o proporcional também me deixaria sem ver
    await banco.percentual.create({
      data: {
        casaId: (await banco.casa.findFirstOrThrow()).id,
        mes: '2026-08',
        percentualDono: eu === 'dono' ? 0 : 10000,
      },
    })
    expect((await criar(eu, { pagoPor: ela, mes: '2026-08' })).status).toBe(400)
    expect(await banco.lancamento.count()).toBe(0)
  })

  it('não se tira do próprio lançamento ao editar', async () => {
    const { id } = (await criar(eu)).body
    const resposta = await como(eu, 'put', `/api/lancamentos/${id}`).send(
      gasto({ pagoPor: ela, divisao: soDe(ela) }),
    )
    expect(resposta.status).toBe(400)
    expect((await listar(eu)).lancamentos).toMatchObject([{ id, podeEditar: true }])
  })

  it('passa o pagamento para a outra pessoa se continuar com parte', async () => {
    const { id } = (await criar(eu)).body
    const resposta = await como(eu, 'put', `/api/lancamentos/${id}`).send(gasto({ pagoPor: ela }))
    expect(resposta.body).toMatchObject({ pagoPor: ela, podeEditar: false })
    expect((await como(eu, 'delete', `/api/lancamentos/${id}`)).status).toBe(403)
  })

  it('ignora ids enviados pela tela', async () => {
    const outros = await banco.usuario.findMany()
    const resposta = await criar(eu, {
      id: 4242,
      casaId: 4242,
      pagoPorId: outros.find((u) => u.papel !== (eu === 'dono' ? 'DONO' : 'OUTRA'))!.id,
      usuarioId: 4242,
      contaFixaId: 4242,
    })
    expect(resposta.status).toBe(201)
    expect(resposta.body.id).not.toBe(4242)
    expect(resposta.body.pagoPor).toBe(eu)
  })

  it('vê só nome e papel das duas pessoas, e as opções fixas', async () => {
    const pessoas = await como(eu, 'get', '/api/pessoas')
    expect(pessoas.body).toEqual([
      { nome: 'Ana Teste', pessoa: 'dono' },
      { nome: 'Bia Teste', pessoa: 'outra' },
    ])
    expect((await como(eu, 'get', '/api/opcoes')).body).toEqual({
      categorias: [...CATEGORIAS],
      formasPagamento: ['cartao', 'pix', 'debito', 'dinheiro', 'descontoEmFolha'],
    })
  })
})

describe('percentual do mês', () => {
  const gravados = () =>
    banco.percentual.findMany({
      select: { mes: true, percentualDono: true },
      orderBy: { mes: 'asc' },
    })

  const mudar = (mes: string, percentualDono: number) =>
    banco.percentual.updateMany({ where: { mes }, data: { percentualDono } })

  it('consultar um mês não o grava', async () => {
    expect((await listar('dono', '2027-06')).percentualDono).toBe(7000)
    expect(await gravados()).toEqual([])
  })

  it('lançamento recusado não grava o percentual', async () => {
    const divisao = { tipo: 'personalizado', parteDono: 1, parteOutra: 1 }
    expect((await criar('dono', { divisao })).status).toBe(400)
    expect(await gravados()).toEqual([])
  })

  it('fixa ao salvar, copia o anterior mais recente e não muda os outros meses', async () => {
    await criar('dono', { data: '2026-03-02' })
    await mudar('2026-03', 6000)
    await criar('outra', { data: '2026-05-02' })
    await mudar('2026-05', 5500)

    expect((await listar('outra', '2026-04')).percentualDono).toBe(6000)
    expect((await listar('outra', '2026-09')).percentualDono).toBe(5500)
    // Sem mês anterior, vale o inicial
    expect((await listar('dono', '2026-01')).percentualDono).toBe(7000)
    expect(await gravados()).toEqual([
      { mes: '2026-03', percentualDono: 6000 },
      { mes: '2026-05', percentualDono: 5500 },
    ])
  })

  it('grava uma vez só com lançamentos ao mesmo tempo', async () => {
    for (const mes of ['01', '02', '03', '04', '05']) {
      const respostas = await Promise.all(
        (['dono', 'outra', 'dono', 'outra', 'dono', 'outra'] as const).map((quem) =>
          criar(quem, { data: `2026-${mes}-02` }),
        ),
      )
      expect(new Set(respostas.map((r) => r.status))).toEqual(new Set([201]))
    }
    expect(await gravados()).toHaveLength(5)
  })
})

describe('validação e proteção', () => {
  it('usa o mês da data quando o mês de referência não vem', async () => {
    expect((await criar('dono', { data: '2026-02-28' })).body.mes).toBe('2026-02')
    expect((await criar('dono', { data: '2026-02-28', mes: '2026-03' })).body.mes).toBe('2026-03')
  })

  it.each([
    { valor: 0 },
    { valor: 10.5 },
    { valor: '100' },
    { valor: 2_147_483_648 },
    { data: '2026-02-30' },
    { data: '1999-01-01' },
    { mes: '2026-13' },
    { descricao: '   ' },
    { descricao: 'x'.repeat(201) },
    { categoria: 'Inventada' },
    { formaPagamento: 'cheque' },
    { pagoPor: 'ninguem' },
    { divisao: { tipo: 'outro' } },
    { divisao: { tipo: 'personalizado', parteDono: 6000, parteOutra: 3000 } },
    { divisao: { tipo: 'personalizado', parteDono: 11000, parteOutra: -1000 } },
  ])('recusa %j', async (extra) => {
    const resposta = await criar('dono', extra)
    expect(resposta.status).toBe(400)
    expect(resposta.body.erro).toEqual(expect.any(String))
    expect(await banco.lancamento.count()).toBe(0)
  })

  it('exige login em todas as rotas', async () => {
    for (const [metodo, caminho] of [
      ['get', `/api/lancamentos?mes=${MES}`],
      ['post', '/api/lancamentos'],
      ['post', '/api/lancamentos/excluir'],
      ['put', '/api/lancamentos/1'],
      ['delete', '/api/lancamentos/1'],
      ['get', '/api/pessoas'],
      ['get', '/api/opcoes'],
    ] as const) {
      const resposta = await request(app)[metodo](caminho).set('Origin', ORIGEM)
      expect(resposta.status).toBe(401)
    }
  })

  it('recusa alteração de outra origem ou sem origem', async () => {
    const { id } = (await criar('dono')).body
    for (const [metodo, caminho] of [
      ['post', '/api/lancamentos'],
      ['post', '/api/lancamentos/excluir'],
      ['put', `/api/lancamentos/${id}`],
      ['patch', `/api/lancamentos/${id}`],
      ['delete', `/api/lancamentos/${id}`],
    ] as const) {
      const base = () => request(app)[metodo](caminho).set('Cookie', cookies.dono)
      expect((await base().send(gasto())).status).toBe(403)
      expect((await base().set('Origin', 'http://mal.example').send(gasto())).status).toBe(403)
    }
    expect(await banco.lancamento.count()).toBe(1)
  })
})
