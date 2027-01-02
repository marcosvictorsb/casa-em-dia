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

// Fatura fictícia. O mês atual dos testes é 2026-12.
const fatura = (...linhas: string[]) =>
  ['"Data","Lançamento","Categoria","Tipo","Valor"', ...linhas].join('\n')
const linha = (parcela: string, valor: string, loja = 'LOJA INVENTADA') =>
  `"10/10/2026","${loja}","COMPRAS","Parcela ${parcela}","${valor}"`
const TERCEIRA = fatura(linha('3/5', 'R$ 100,01'))
const QUARTA = fatura(linha('4/5', 'R$ 100,00'))

interface Item {
  chave: string
  categoria: string
  divisao: object
  jaImportado: boolean
  parcelaPrevista: string | null
}

async function previa(quem: Quem, mes: string, texto: string) {
  const resposta = await pedir(app, 'post', '/api/importacoes/previa', cookies[quem], {
    mes,
    texto,
  })
  expect(resposta.status).toBe(200)
  return resposta.body.itens as Item[]
}

/** Confirma todos os itens do arquivo, com a divisão informada ou sem nenhuma. */
async function importar(quem: Quem, mes: string, texto: string, divisao?: object) {
  const itens = (await previa(quem, mes, texto)).map(({ chave }) => ({
    chave,
    incluir: true,
    divisao,
  }))
  const resposta = await pedir(app, 'post', '/api/importacoes', cookies[quem], {
    mes,
    texto,
    itens,
  })
  expect(resposta.status).toBe(201)
}

async function listar(quem: Quem, mes: string) {
  const resposta = await pedir(app, 'get', `/api/lancamentos?mes=${mes}`, cookies[quem])
  expect(resposta.status).toBe(200)
  return resposta.body.lancamentos as { id: number | string; valor: number; previsto: boolean }[]
}

async function resumo(quem: Quem, mes: string) {
  const resposta = await pedir(app, 'get', `/api/resumo?mes=${mes}`, cookies[quem])
  expect(resposta.status).toBe(200)
  return resposta.body
}

/** Só o dono da casa muda o percentual. */
async function percentualDoMes(mes: string, percentualDono: number) {
  const caminho = `/api/percentual/${mes}`
  const resposta = await pedir(app, 'put', caminho, cookies.dono, { percentualDono })
  expect(resposta.status).toBe(200)
}

/** Troca a categoria do que foi gravado, como quem edita o lançamento. */
const categorizar = (categoria: string) => banco.lancamento.updateMany({ data: { categoria } })

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('parcelas futuras: %s', (eu, ela) => {
  const soMeu = { tipo: eu === 'dono' ? 'soDono' : 'soOutra' }

  it.each([
    ['a descrição', { descricao: 'Sofá' }],
    ['o valor', { valorCentavos: 12000 }],
  ])('mudar %s de uma parcela não duplica a previsão', async (_caso, mudanca) => {
    await importar(eu, '2026-11', fatura(linha('2/5', 'R$ 100,00')), soMeu)
    await importar(eu, '2026-12', TERCEIRA, soMeu)
    for (const numero of [2, 3]) {
      await banco.lancamento.updateMany({ data: { descricao: 'LOJA INVENTADA', valorCentavos: 10000 } })
      await banco.lancamento.updateMany({ where: { parcelaNumero: numero }, data: mudanca })
      expect(await listar(eu, '2027-01')).toHaveLength(1)
      expect(await listar(eu, '2027-02')).toHaveLength(1)
    }
  })

  it('prevê na listagem só os meses futuros, sem gravar nem permitir alterar', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'meio' })
    const { id } = await banco.lancamento.findFirstOrThrow()
    const antes = await banco.percentual.findMany()

    for (const quem of [eu, ela]) {
      for (const [mes, numero] of [
        ['2027-01', 4],
        ['2027-02', 5],
      ] as const) {
        expect(await listar(quem, mes)).toStrictEqual([
          {
            id: `previsto-parcela-${id}-${numero}`,
            data: '2026-10-10',
            mes,
            descricao: 'LOJA INVENTADA',
            categoria: 'Compras',
            formaPagamento: 'cartao',
            valor: 10001,
            pagoPor: eu,
            divisao: { tipo: 'meio' },
            contaFixa: false,
            previsto: true,
            podeEditar: false,
            parcela: { numero, total: 5 },
            podeVirarContaFixa: false,
          },
        ])
      }
      expect(await listar(quem, '2027-03')).toEqual([])
    }

    const alvo = `previsto-parcela-${id}-4`
    for (const quem of [eu, ela]) {
      const caminho = `/api/lancamentos/${alvo}`
      expect((await pedir(app, 'put', caminho, cookies[quem], {})).status).toBe(404)
      expect((await pedir(app, 'delete', caminho, cookies[quem])).status).toBe(404)
      expect((await pedir(app, 'post', `${caminho}/conta-fixa`, cookies[quem], {})).status).toBe(
        404,
      )
      const lote = { ids: [alvo] }
      expect(
        (await pedir(app, 'post', '/api/lancamentos/excluir', cookies[quem], lote)).status,
      ).toBe(400)
    }
    expect(await banco.lancamento.count()).toBe(1)
    expect(await banco.percentual.findMany()).toEqual(antes)
  })

  it('entra no resumo dos dois, com o percentual de cada mês', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'proporcional' })
    await percentualDoMes('2027-02', 5000)
    const parte = (quem: Quem, dono: number) => (quem === 'dono' ? dono : 10001 - dono)

    for (const quem of [eu, ela]) {
      // A parte da outra é arredondada: 3000 de 10001 a 70%, e 5001 a 50%
      expect(await resumo(quem, '2027-01')).toMatchObject({
        previsao: true,
        minhaParte: parte(quem, 7001),
        podeMarcarComoPago: false,
      })
      expect(await resumo(quem, '2027-02')).toMatchObject({ minhaParte: parte(quem, 5000) })
    }
  })

  it('o que o outro não vê não aparece para ele, nem na previsão', async () => {
    await importar(eu, '2026-12', TERCEIRA)
    expect(await listar(eu, '2027-01')).toHaveLength(1)
    expect(await listar(ela, '2027-01')).toEqual([])
    expect(await resumo(ela, '2027-01')).toMatchObject({ minhaParte: 0 })
    expect(JSON.stringify(await resumo(ela, '2027-01'))).not.toContain('LOJA INVENTADA')
    // Nem a conferência da fatura dela leva em conta as minhas parcelas
    expect(await previa(ela, '2027-01', QUARTA)).toMatchObject([
      { categoria: 'Compras', parcelaPrevista: null },
    ])
  })

  it('proporcional com 0% no mês previsto não aparece para quem não tem parte', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'proporcional' })
    const percentualDono = ela === 'dono' ? 0 : 10000
    await percentualDoMes('2027-01', percentualDono)
    expect(await listar(ela, '2027-01')).toEqual([])
    expect(await listar(eu, '2027-01')).toHaveLength(1)
  })

  it('a fatura seguinte confirma a prevista, com centavos diferentes, sem duplicar', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'meio' })
    await categorizar('Moradia')

    expect(await previa(eu, '2027-01', QUARTA)).toMatchObject([
      { categoria: 'Moradia', divisao: { tipo: 'meio' }, parcelaPrevista: 'confirmada' },
    ])
    // A categoria é a da prevista mesmo sem a tela mandar nada; a divisão, não
    await importar(eu, '2027-01', QUARTA)
    expect(
      await banco.lancamento.findFirstOrThrow({ where: { mes: '2027-01' } }),
    ).toMatchObject({ categoria: 'Moradia', divisao: eu === 'dono' ? 'SO_DONO' : 'SO_OUTRA' })

    expect(await listar(eu, '2027-01')).toMatchObject([{ previsto: false, valor: 10000 }])
    // A seguinte repete a última parcela real
    expect(await listar(eu, '2027-02')).toMatchObject([
      { previsto: true, valor: 10000, divisao: soMeu, parcela: { numero: 5, total: 5 } },
    ])
    expect(await listar(ela, '2027-02')).toEqual([])
    // Reimportar não muda a marca do que já entrou
    expect(await previa(eu, '2027-01', QUARTA)).toMatchObject([
      { jaImportado: true, parcelaPrevista: null },
    ])
  })

  it('a personalizada mantém a parte da outra pessoa e ajusta os centavos', async () => {
    const divisao = { tipo: 'personalizado', parteDono: 7001, parteOutra: 3000 }
    await importar(eu, '2026-12', TERCEIRA, divisao)
    expect(await previa(eu, '2027-01', QUARTA)).toMatchObject([
      {
        parcelaPrevista: 'confirmada',
        divisao: { tipo: 'personalizado', parteDono: 7000, parteOutra: 3000 },
      },
    ])
  })

  it('na dúvida só marca, e não troca categoria nem divisão', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'meio' })
    await categorizar('Moradia')
    const parecida = fatura(linha('4/5', 'R$ 100,01', 'LOJA INVENTADA CIDADE BRA'))

    expect(await previa(eu, '2027-01', parecida)).toMatchObject([
      { categoria: 'Compras', divisao: soMeu, parcelaPrevista: 'emDuvida' },
    ])
    await importar(eu, '2027-01', parecida)
    expect(
      await banco.lancamento.findFirstOrThrow({ where: { mes: '2027-01' } }),
    ).toMatchObject({ categoria: 'Compras' })
  })

  it('excluir o lançamento real tira as previstas dele', async () => {
    await importar(eu, '2026-12', TERCEIRA, { tipo: 'meio' })
    const { id } = await banco.lancamento.findFirstOrThrow()
    expect((await pedir(app, 'delete', `/api/lancamentos/${id}`, cookies[eu])).status).toBe(204)
    for (const quem of [eu, ela]) {
      expect(await listar(quem, '2027-01')).toEqual([])
      expect(await resumo(quem, '2027-01')).toMatchObject({ minhaParte: 0 })
    }
  })
})
