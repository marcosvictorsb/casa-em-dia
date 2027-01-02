import { describe, expect, it } from 'vitest'
import {
  ajustarDivisao,
  conciliarParcelas,
  planejarProjecoes,
  projetarParcelas,
  TOLERANCIA_DA_PARCELA_EM_CENTAVOS,
  type ParcelaPrevista,
} from './parcelas'

// Todos os dados são fictícios.
const prevista = (campos: Partial<ParcelaPrevista> = {}): ParcelaPrevista => ({
  mes: '2026-12',
  data: '2026-09-10',
  descricao: 'LOJA FICTICIA',
  valor: 10000,
  parcela: { numero: 4, total: 10 },
  divisao: { tipo: 'soDono' },
  ...campos,
})

const item = (campos: Partial<ParcelaPrevista> = {}) => {
  const { data, descricao, valor, parcela } = prevista(campos)
  return { data, descricao, valor, parcela }
}

const situacoes = (itens: ReturnType<typeof item>[], previstas: ParcelaPrevista[]) =>
  conciliarParcelas(itens, previstas).map((r) => r.situacao)

/** Índice da prevista que cada item confirmou. */
const pares = (itens: ReturnType<typeof item>[], previstas: ParcelaPrevista[]) =>
  conciliarParcelas(itens, previstas).map((r) =>
    r.situacao === 'confirma' ? previstas.indexOf(r.prevista) : r.situacao,
  )

describe('projetarParcelas', () => {
  it('gera de N+1 até M, um mês cada, atravessando o ano', () => {
    const origem = prevista({ mes: '2026-11', parcela: { numero: 2, total: 5 } })
    expect(projetarParcelas(origem)).toEqual([
      { ...origem, mes: '2026-12', parcela: { numero: 3, total: 5 } },
      { ...origem, mes: '2027-01', parcela: { numero: 4, total: 5 } },
      { ...origem, mes: '2027-02', parcela: { numero: 5, total: 5 } },
    ])
  })

  it('cada previsão aponta o lançamento de origem, o da parcela mais adiantada', () => {
    expect(projetarParcelas(prevista({ origem: 7 })).map((p) => p.origem)).toEqual(
      Array.from({ length: 6 }, () => 7),
    )
    const novas = [
      prevista({ origem: 1, mes: '2026-11', parcela: { numero: 3, total: 6 } }),
      prevista({ origem: 2, mes: '2026-12', parcela: { numero: 4, total: 6 } }),
    ]
    expect(planejarProjecoes(novas, []).criar.map((p) => p.origem)).toEqual([2, 2])
  })

  it('mantém a data da compra, o valor, a divisão e a categoria', () => {
    const origem = prevista({
      valor: 3333,
      categoria: 'Compras',
      divisao: { tipo: 'personalizado', parteDono: 2000, parteOutra: 1333 },
    })
    for (const p of projetarParcelas(origem)) {
      expect(p).toMatchObject({
        data: '2026-09-10',
        valor: 3333,
        categoria: 'Compras',
        divisao: origem.divisao,
      })
    }
  })

  it('não gera nada na última parcela', () => {
    expect(projetarParcelas(prevista({ parcela: { numero: 10, total: 10 } }))).toEqual([])
  })

  it('não gera nada para valor zero', () => {
    expect(projetarParcelas(prevista({ valor: 0 }))).toEqual([])
  })

  it('projeta estorno parcelado com o mesmo sinal', () => {
    const origem = prevista({ valor: -500, parcela: { numero: 1, total: 2 } })
    expect(projetarParcelas(origem).map((p) => p.valor)).toEqual([-500])
  })

  it.each<Partial<ParcelaPrevista>>([
    { valor: 10.5 },
    { mes: '2026-13' },
    { mes: '12/2026' },
    { parcela: { numero: 0, total: 3 } },
    { parcela: { numero: 4, total: 3 } },
    { parcela: { numero: 1.5, total: 3 } },
    { divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } },
  ])('recusa %o', (campos) => {
    expect(() => projetarParcelas(prevista(campos))).toThrow()
  })
})

describe('ajustarDivisao', () => {
  const personalizado = (parteDono: number, parteOutra: number) =>
    ({ tipo: 'personalizado', parteDono, parteOutra }) as const

  it('não muda a divisão que não é personalizada', () => {
    expect(ajustarDivisao({ tipo: 'meio' }, 101)).toEqual({ tipo: 'meio' })
  })

  it.each([
    [personalizado(7000, 3000), 10001, personalizado(7001, 3000)],
    [personalizado(7000, 3000), 9999, personalizado(6999, 3000)],
    [personalizado(0, 10000), 10001, personalizado(0, 10001)],
    [personalizado(10000, 0), 9999, personalizado(9999, 0)],
    [personalizado(1, 9999), 9998, personalizado(0, 9998)],
    [personalizado(-7000, -3000), -10001, personalizado(-7001, -3000)],
  ])('a diferença fica com o dono: %o para %i', (divisao, valor, esperada) => {
    expect(ajustarDivisao(divisao, valor)).toEqual(esperada)
  })
})

describe('conciliarParcelas', () => {
  it('confirma a parcela prevista e devolve o mesmo objeto', () => {
    const p = { ...prevista(), id: 7 }
    const [resultado] = conciliarParcelas([item()], [p])
    expect(resultado).toMatchObject({ situacao: 'confirma' })
    expect(resultado?.situacao === 'confirma' && resultado.prevista.id).toBe(7)
  })

  it('aceita centavos diferentes até a tolerância', () => {
    const limite = 10000 + TOLERANCIA_DA_PARCELA_EM_CENTAVOS
    expect(situacoes([item({ valor: limite })], [prevista()])).toEqual(['confirma'])
    expect(situacoes([item({ valor: limite + 1 })], [prevista()])).toEqual(['nova'])
  })

  it('não casa estorno com compra', () => {
    expect(situacoes([item({ valor: -10 })], [prevista({ valor: 10 })])).toEqual(['nova'])
  })

  it('ignora maiúsculas, acentos e espaços repetidos na loja', () => {
    expect(situacoes([item({ descricao: 'loja   fictícia' })], [prevista()])).toEqual(['confirma'])
  })

  it.each([
    ['LOJA FICTICIA   CIDADE   BRA', 'LOJA FICTICIA'],
    ['LOJA FICTICIA', 'LOJA FICTICIA SAO PAULO BRA'],
    ['MERCADO', 'MERCADO LIVRE OSASCO BRA'],
    ['UBER', 'UBER EATS CIDADE BRA'],
    ['POSTO', 'POSTO SHELL CIDADE BRA'],
  ])('só pelo começo do nome, "%s" e "%s" é ambíguo', (a, b) => {
    const previstas = [prevista({ descricao: b })]
    expect(conciliarParcelas([item({ descricao: a })], previstas)).toEqual([
      { item: item({ descricao: a }), situacao: 'ambigua', candidatas: previstas },
    ])
  })

  it('prefere a loja idêntica à que só começa igual', () => {
    const previstas = [prevista({ descricao: 'LOJA FICTICIA CIDADE BRA' }), prevista()]
    expect(pares([item({ valor: 10001 })], previstas)).toEqual([1])
  })

  it.each([
    ['LOJA FICTICIA FILIAL', 'LOJA FICTICIA'],
    ['LOJA FICTICIANA CIDADE BRA', 'LOJA FICTICIA'],
    ['LOJA FICTICIA NORTE BRA', 'LOJA FICTICIA SUL BRA'],
  ])('não casa "%s" com "%s"', (a, b) => {
    expect(situacoes([item({ descricao: a })], [prevista({ descricao: b })])).toEqual(['nova'])
  })

  it.each<Partial<ParcelaPrevista>>([
    { data: '2026-09-11' },
    { parcela: { numero: 5, total: 10 } },
    { parcela: { numero: 4, total: 12 } },
  ])('não casa quando muda %o', (campos) => {
    expect(situacoes([item(campos)], [prevista()])).toEqual(['nova'])
  })

  it('não olha o mês da prevista, para não duplicar fatura lançada em outro mês', () => {
    expect(situacoes([item()], [prevista({ mes: '2027-01' })])).toEqual(['confirma'])
  })

  it('compra à vista nunca confirma parcela', () => {
    expect(conciliarParcelas([{ ...item(), parcela: null }], [prevista()])[0]?.situacao).toBe('nova')
  })

  it('duas compras idênticas confirmam uma prevista cada', () => {
    expect(pares([item(), item()], [prevista(), prevista()])).toEqual([0, 1])
  })

  it('duas compras idênticas com divisões diferentes também, pois o conjunto é o mesmo', () => {
    const previstas = [prevista(), prevista({ divisao: { tipo: 'meio' } })]
    expect(pares([item(), item()], previstas)).toEqual([0, 1])
  })

  it('uma das compras idênticas confirma e a que sobra é nova', () => {
    expect(pares([item(), item()], [prevista()])).toEqual([0, 'nova'])
  })

  it('com um item só para duas previstas iguais, confirma uma', () => {
    expect(pares([item()], [prevista(), prevista()])).toEqual([0])
  })

  it('com um item só para previstas de divisões diferentes, é ambíguo', () => {
    const previstas = [prevista(), prevista({ divisao: { tipo: 'meio' } })]
    expect(conciliarParcelas([item()], previstas)).toEqual([
      { item: item(), situacao: 'ambigua', candidatas: previstas },
    ])
  })

  it('separa parcelamentos diferentes da mesma loja no mesmo dia pelo valor', () => {
    const previstas = [prevista({ valor: 5000 }), prevista({ valor: 8000 })]
    expect(pares([item({ valor: 8001 }), item({ valor: 5000 })], previstas)).toEqual([1, 0])
  })

  it('com valores próximos, o valor exato decide primeiro', () => {
    const previstas = [prevista({ valor: 5000 }), prevista({ valor: 5050 })]
    expect(pares([item({ valor: 5050 }), item({ valor: 5001 })], previstas)).toEqual([1, 0])
  })

  it('não adivinha entre valores próximos sem correspondência exata', () => {
    const previstas = [prevista({ valor: 5000 }), prevista({ valor: 5050 })]
    expect(situacoes([item({ valor: 5010 }), item({ valor: 5060 })], previstas)).toEqual([
      'ambigua',
      'ambigua',
    ])
  })

  it('duas compras e uma prevista, com valores diferentes, é ambíguo', () => {
    expect(situacoes([item({ valor: 10001 }), item({ valor: 10002 })], [prevista()])).toEqual([
      'ambigua',
      'ambigua',
    ])
  })

  it('não consome uma prevista que está em dúvida para outro item', () => {
    const previstas = [prevista(), prevista({ divisao: { tipo: 'meio' } })]
    const itens = [item(), item({ valor: 10005 }), item({ valor: 10005 })]
    expect(situacoes(itens, previstas)).toEqual(['ambigua', 'ambigua', 'ambigua'])
  })

  it('não altera as listas recebidas', () => {
    const itens = [item()]
    const previstas = [prevista()]
    conciliarParcelas(itens, previstas)
    expect(itens).toEqual([item()])
    expect(previstas).toEqual([prevista()])
  })
})

describe('planejarProjecoes', () => {
  const parcela = (numero: number, campos: Partial<ParcelaPrevista> = {}) =>
    prevista({ parcela: { numero, total: 6 }, ...campos })

  const resumo = (lista: ParcelaPrevista[]) =>
    lista.map((p) => [p.parcela.numero, p.mes, p.valor])

  const numeros = (lista: ParcelaPrevista[]) => lista.map((p) => p.parcela.numero)

  it('sem nada gravado, cria todas as seguintes', () => {
    const origem = parcela(4)
    expect(planejarProjecoes([origem], [])).toEqual({
      criar: projetarParcelas(origem),
      ambiguas: [],
    })
  })

  it('fatura antiga depois: não recria a 4/6 real nem as previstas', () => {
    const existentes = [4, 5, 6].map((n) => parcela(n))
    const antiga = parcela(3, { mes: '2026-11' })
    expect(planejarProjecoes([antiga], existentes)).toEqual({ criar: [], ambiguas: [] })
  })

  it('cria só o que falta, mesmo com centavos diferentes', () => {
    const { criar } = planejarProjecoes([parcela(3)], [parcela(4, { valor: 10002 })])
    expect(numeros(criar)).toEqual([5, 6])
  })

  it('não altera as parcelas existentes', () => {
    const existentes = [parcela(4, { valor: 10002, divisao: { tipo: 'meio' } })]
    const copia = structuredClone(existentes)
    planejarProjecoes([parcela(3)], existentes)
    expect(existentes).toEqual(copia)
  })

  it('loja que só começa igual: não cria e reporta', () => {
    const existentes = [parcela(4, { descricao: 'LOJA FICTICIA CIDADE BRA' })]
    const { criar, ambiguas } = planejarProjecoes([parcela(3)], existentes)
    expect(numeros(criar)).toEqual([5, 6])
    expect(ambiguas).toEqual([{ parcela: parcela(4, { mes: '2027-01' }), candidatas: existentes }])
  })

  it('valores próximos e só uma gravada: não cria nenhuma das duas e reporta', () => {
    const novas = [parcela(5, { valor: 10000 }), parcela(5, { valor: 10050 })]
    const { criar, ambiguas } = planejarProjecoes(novas, [parcela(6, { valor: 10020 })])
    expect(criar).toEqual([])
    expect(ambiguas.map((a) => a.parcela.valor)).toEqual([10000, 10050])
  })

  it('4/6 e 5/6 no mesmo arquivo: só a 6/6, com o valor da mais recente', () => {
    const novas = [parcela(4, { valor: 10001 }), parcela(5, { mes: '2026-12' })]
    const { criar, ambiguas } = planejarProjecoes(novas, [])
    expect(resumo(criar)).toEqual([[6, '2027-01', 10000]])
    expect(ambiguas).toEqual([])
  })

  it('a ordem das linhas no arquivo não muda o resultado', () => {
    const novas = [parcela(5), parcela(3), parcela(4)]
    expect(numeros(planejarProjecoes(novas, []).criar)).toEqual([6])
  })

  it('duas compras idênticas continuam sendo duas', () => {
    const { criar } = planejarProjecoes([parcela(4), parcela(4)], [])
    expect(numeros(criar)).toEqual([5, 5, 6, 6])
  })

  it('duas compras idênticas com 4/6 e 5/6 no mesmo arquivo', () => {
    const novas = [parcela(4), parcela(4), parcela(5), parcela(5)]
    expect(numeros(planejarProjecoes(novas, []).criar)).toEqual([6, 6])
  })

  it('duas compras idênticas, só uma com a parcela antecipada', () => {
    const novas = [parcela(4), parcela(4), parcela(5)]
    expect(numeros(planejarProjecoes(novas, []).criar)).toEqual([5, 6, 6])
  })

  it('com uma gravada e duas compras idênticas, cria a outra', () => {
    const existentes = [parcela(5), parcela(6)]
    const { criar } = planejarProjecoes([parcela(4), parcela(4)], existentes)
    expect(numeros(criar)).toEqual([5, 6])
  })

  it('não cria por outro caminho o que já ficou em dúvida no mesmo lote', () => {
    const novas = [
      parcela(5, { valor: 10000 }),
      parcela(5, { valor: 10050 }),
      parcela(4, { valor: 10000 }),
    ]
    const { criar } = planejarProjecoes(novas, [parcela(6, { valor: 10020 })])
    expect(numeros(criar)).toEqual([])
  })
})
