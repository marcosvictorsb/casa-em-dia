import '@configs/env'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarApp } from '../../app'
import type { Banco } from '@infra/database/banco'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories'

const ORIGEM = 'http://localhost:5173'
const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'
const MES = '2027-01'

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
type Item = {
  chave: string
  descricao: string
  valor: number
  divisao: { tipo: string }
  jaImportado: boolean
}

let banco: Banco
let app: ReturnType<typeof criarApp>
const cookies = { dono: '', outra: '' }

const enviar = (quem: Eu, caminho: string, corpo: object) =>
  request(app).post(caminho).set('Cookie', cookies[quem]).set('Origin', ORIGEM).send(corpo)

const fatura = (...linhas: string[]) =>
  ['"Data","Lançamento","Categoria","Tipo","Valor"', ...linhas].join('\n')
const linha = (data: string, loja: string, tipo: string, valor: string) =>
  `"${data}","${loja}","SUPERMERCADO","${tipo}","${valor}"`

const TEXTO = fatura(
  linha('15/12/2026', 'MERCADO FICTICIO', 'Compra à vista', 'R$ 100,00'),
  linha('15/12/2026', 'MERCADO FICTICIO', 'Compra à vista', 'R$ 100,00'),
  linha('20/12/2026', 'LOJA INVENTADA', 'Parcela 2/10', 'R$ 1.234,56'),
  linha('05/01/2027', 'PAGAMENTO ON LINE', 'Compra à vista', '-R$ 500,00'),
  linha('06/01/2027', 'ITEM ZERADO', 'Compra à vista', 'R$ 0,00'),
)

async function previa(quem: Eu, texto = TEXTO) {
  const resposta = await enviar(quem, '/api/importacoes/previa', { mes: MES, texto })
  expect(resposta.status).toBe(200)
  return resposta.body as { percentualDono: number; ignorados: number; itens: Item[] }
}

const todos = (itens: Item[], extra: object = {}) =>
  itens.map(({ chave }) => ({ chave, incluir: true, ...extra }))

const confirmar = (quem: Eu, itens: object[], texto = TEXTO, mes = MES) =>
  enviar(quem, '/api/importacoes', { mes, texto, itens })

const listar = async (quem: Eu) =>
  (await request(app).get(`/api/lancamentos?mes=${MES}`).set('Cookie', cookies[quem])).body
    .lancamentos as { id: number; descricao: string; divisao: { tipo: string } }[]

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await esvaziar(banco)
  await criarCasaComUsuarios(banco, ambiente)
  app = criarApp({
    banco,
    segredoJwt: SEGREDO,
    origens: [ORIGEM],
    producao: false,
    agora: () => new Date('2026-12-29T12:00:00Z'),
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
  await banco.lancamento.deleteMany()
  await banco.percentual.deleteMany()
})

afterAll(async () => {
  await banco?.$disconnect()
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('importação da fatura: %s', (eu, ela) => {
  const meu = eu === 'dono' ? 'soDono' : 'soOutra'
  const dela = ela === 'dono' ? 'soDono' : 'soOutra'

  it('mostra a prévia sem gravar, com tudo só meu', async () => {
    const lida = await previa(eu)
    expect(lida.percentualDono).toBe(7000)
    expect(lida.ignorados).toBe(1)
    expect(lida.itens.map((item) => item.valor)).toEqual([10000, 10000, 123456, -50000])
    expect(new Set(lida.itens.map((item) => item.chave)).size).toBe(4)
    for (const item of lida.itens) {
      expect(item).toMatchObject({ divisao: { tipo: meu }, jaImportado: false })
    }
    expect(lida.itens[2]).toEqual({
      chave: expect.stringMatching(/^[0-9a-f]{64}$/),
      data: '2026-12-20',
      descricao: 'LOJA INVENTADA',
      categoria: 'Supermercado',
      parcela: { numero: 2, total: 10 },
      valor: 123456,
      divisao: { tipo: meu },
      jaImportado: false,
      parcelaPrevista: null,
      contaFixaSugerida: null,
    })
    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(0)
  })

  it('grava no mês da fatura, privado, no cartão, e fixa o percentual', async () => {
    const { itens } = await previa(eu)
    const resposta = await confirmar(eu, todos(itens))
    expect(resposta.status).toBe(201)
    expect(resposta.body).toEqual({ mes: MES, importados: 4, jaImportados: 0, vinculados: 0 })
    const meus = await listar(eu)
    expect(meus).toHaveLength(4)
    expect(meus[0]).toMatchObject({
      data: '2026-12-15',
      mes: MES,
      formaPagamento: 'cartao',
      pagoPor: eu,
      divisao: { tipo: meu },
      podeEditar: true,
    })
    expect(await listar(ela)).toEqual([])
    const parcelado = await banco.lancamento.findFirstOrThrow({
      where: { descricao: 'LOJA INVENTADA' },
    })
    expect([parcelado.parcelaNumero, parcelado.parcelaTotal]).toEqual([2, 10])
    expect(await banco.percentual.findMany()).toMatchObject([{ mes: MES, percentualDono: 7000 }])
  })

  it('respeita as escolhas e ignora valores enviados pela tela', async () => {
    const { itens } = await previa(eu)
    const resposta = await confirmar(eu, [
      {
        chave: itens[0]!.chave,
        incluir: true,
        divisao: { tipo: 'meio' },
        valor: 1,
        mes: '2026-01',
      },
      { chave: itens[1]!.chave, incluir: false },
      {
        chave: itens[2]!.chave,
        incluir: true,
        divisao: { tipo: 'personalizado', parteDono: 100000, parteOutra: 23456 },
      },
    ])
    expect(resposta.body).toMatchObject({ importados: 2 })
    // O que foi dividido aparece para a outra pessoa
    expect(await listar(ela)).toMatchObject([
      { descricao: 'MERCADO FICTICIO', valor: 10000, mes: MES, divisao: { tipo: 'meio' } },
      { descricao: 'LOJA INVENTADA', divisao: { tipo: 'personalizado' } },
    ])
  })

  it('não duplica ao reimportar, e permite importar de novo o que foi excluído', async () => {
    const { itens } = await previa(eu)
    await confirmar(eu, todos([itens[0]!]))
    expect((await previa(eu)).itens.map((item) => item.jaImportado)).toEqual([
      true,
      false,
      false,
      false,
    ])
    const outroMes = await confirmar(eu, todos(itens), TEXTO, '2027-02')
    expect(outroMes.body).toMatchObject({ importados: 3, jaImportados: 1 })
    expect((await confirmar(eu, todos(itens))).body).toMatchObject({
      importados: 0,
      jaImportados: 4,
    })
    expect(await banco.lancamento.count()).toBe(4)

    const [primeiro] = await listar(eu)
    await request(app)
      .delete(`/api/lancamentos/${primeiro!.id}`)
      .set('Cookie', cookies[eu])
      .set('Origin', ORIGEM)
      .expect(204)
    expect((await confirmar(eu, todos(itens))).body).toMatchObject({
      importados: 1,
      jaImportados: 3,
    })
  })

  it('permite importar de novo o que foi excluído em lote', async () => {
    const { itens } = await previa(eu)
    await confirmar(eu, todos(itens))
    const ids = (await listar(eu)).slice(0, 2).map(({ id }) => id)
    const exclusao = await enviar(eu, '/api/lancamentos/excluir', { ids })
    expect(exclusao.body).toEqual({ excluidos: 2 })
    expect((await previa(eu)).itens.filter((item) => !item.jaImportado)).toHaveLength(2)
    expect((await confirmar(eu, todos(itens))).body).toMatchObject({
      importados: 2,
      jaImportados: 2,
    })
  })

  it('continua reconhecendo o item depois de o pagador ser trocado', async () => {
    const { itens } = await previa(eu)
    await confirmar(eu, todos([itens[0]!], { divisao: { tipo: 'meio' } }))
    const { id } = (await listar(eu))[0]!
    await request(app)
      .put(`/api/lancamentos/${id}`)
      .set('Cookie', cookies[eu])
      .set('Origin', ORIGEM)
      .send({
        data: '2026-12-15',
        mes: MES,
        descricao: 'Mercado',
        categoria: 'Supermercado',
        formaPagamento: 'cartao',
        valor: 10000,
        pagoPor: ela,
        divisao: { tipo: 'meio' },
      })
      .expect(200)
    expect((await previa(eu)).itens[0]!.jaImportado).toBe(true)
  })

  it('duas confirmações ao mesmo tempo gravam uma vez só', async () => {
    const { itens } = await previa(eu)
    const respostas = await Promise.all([confirmar(eu, todos(itens)), confirmar(eu, todos(itens))])
    expect(respostas.map((resposta) => resposta.status)).toEqual([201, 201])
    expect(await banco.lancamento.count()).toBe(4)
  })

  it('não usa nada privado da outra pessoa na sugestão nem no já importado', async () => {
    const { itens } = await previa(ela)
    await confirmar(ela, todos(itens))
    for (const item of (await previa(eu)).itens) {
      expect(item).toMatchObject({ divisao: { tipo: meu }, jaImportado: false })
    }
    // A mesma fatura na conta de cada pessoa não colide
    expect((await confirmar(eu, todos(itens))).body).toMatchObject({ importados: 4 })
    expect((await listar(eu)).every((item) => item.divisao.tipo === meu)).toBe(true)
    expect((await listar(ela)).every((item) => item.divisao.tipo === dela)).toBe(true)
  })

  it('sugere pela marcação que a pessoa pode ver', async () => {
    const { itens } = await previa(ela)
    await confirmar(ela, todos([itens[0]!], { divisao: { tipo: 'meio' } }))
    expect((await previa(eu)).itens.map((item) => item.divisao.tipo)).toEqual([
      'meio',
      'meio',
      meu,
      meu,
    ])
  })

  it('recusa arquivo inválido, chave desconhecida ou repetida e divisão errada', async () => {
    const { itens } = await previa(eu)
    const ruim = fatura(linha('31/02/2026', 'X', 'Compra à vista', 'R$ 1,00'))
    const invalida = await enviar(eu, '/api/importacoes/previa', { mes: MES, texto: ruim })
    expect(invalida.status).toBe(400)
    expect(invalida.body.erro).toBe('Linha 2: data inválida (use DD/MM/AAAA)')

    const [primeiro] = todos(itens)
    const errada = { tipo: 'personalizado', parteDono: 1, parteOutra: 1 }
    for (const escolhas of [
      [{ chave: 'inventada', incluir: true }],
      [primeiro!, primeiro!],
      [primeiro!, { chave: itens[1]!.chave, incluir: true, divisao: errada }],
    ]) {
      expect((await confirmar(eu, escolhas)).status).toBe(400)
    }
    // Arquivo diferente do revisado
    expect((await confirmar(eu, todos(itens), ruim)).status).toBe(400)
    expect((await confirmar(eu, todos(itens), TEXTO, '2027-13')).status).toBe(400)
    expect(await banco.lancamento.count()).toBe(0)
    expect(await banco.percentual.count()).toBe(0)
  })

  it('aceita fatura maior que o limite das outras rotas, até 1 MB', async () => {
    const grande = fatura(
      ...Array.from({ length: 2000 }, (_, i) =>
        linha('15/12/2026', `LOJA FICTICIA NUMERO ${i}`, 'Compra à vista', 'R$ 1,00'),
      ),
    )
    expect(grande.length).toBeGreaterThan(100_000)
    const { itens } = await previa(eu, grande)
    const resposta = await confirmar(eu, todos(itens, { divisao: { tipo: 'meio' } }), grande)
    expect(resposta.body).toMatchObject({ importados: 2000 })

    const enorme = { mes: MES, texto: 'x'.repeat(1_100_000) }
    expect((await enviar(eu, '/api/importacoes/previa', enorme)).status).toBe(413)
    // As demais rotas continuam em 100 kB
    const outra = { texto: 'x'.repeat(200_000) }
    expect((await enviar(eu, '/api/lancamentos', outra)).status).toBe(413)
  }, 30_000)

  it('não escreve o conteúdo da fatura no log', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const falha = vi
      .spyOn(banco, '$transaction')
      .mockRejectedValueOnce(new Error('falhou com MERCADO FICTICIO'))
    const { itens } = await previa(eu)
    expect((await confirmar(eu, todos(itens))).status).toBe(500)
    expect(erro.mock.calls).toEqual([['Falha na importação (Error)']])
    falha.mockRestore()
    erro.mockRestore()
  })
})

describe('importação sem permissão', () => {
  it('exige login e a origem da tela', async () => {
    for (const caminho of ['/api/importacoes', '/api/importacoes/previa']) {
      const corpo = { mes: MES, texto: TEXTO, itens: [] }
      const semLogin = await request(app).post(caminho).set('Origin', ORIGEM).send(corpo)
      expect(semLogin.status).toBe(401)
      const semOrigem = await request(app).post(caminho).set('Cookie', cookies.dono).send(corpo)
      expect(semOrigem.status).toBe(403)
    }
    expect(await banco.lancamento.count()).toBe(0)
  })
})
