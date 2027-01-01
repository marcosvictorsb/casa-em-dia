// Cada gravação fixa o percentual do mês: mudar o percentual depois não o altera.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  entrarTodos,
  limparDados,
  novoApp,
  pedir,
  PESSOAS,
  prepararBancoDeTeste,
  recriarCasa,
  retrato,
  type App,
  type Banco,
  type Metodo,
  type Quem,
} from '../apoio/contrato'

let banco: Banco
let app: App
/** O mesmo app com o relógio em janeiro de 2025. */
let antes: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  app = novoApp(banco)
  antes = novoApp(banco, { agora: () => new Date('2025-01-15T12:00:00Z') })
  cookies = await entrarTodos(app)
}, 60_000)

beforeEach(async () => {
  await limparDados(banco)
  await mudarPadrao(6000)
})

afterAll(async () => {
  await banco?.$disconnect()
})

const chamar = async (quem: Quem, metodo: Metodo, caminho: string, corpo?: object, em = app) => {
  const resposta = retrato(await pedir(em, metodo, caminho, cookies[quem], corpo))
  expect(resposta.status).toBeLessThan(300)
  return resposta.corpo as Record<string, unknown>
}

/**
 * Muda o percentual num mês anterior a todos os dos testes, como se fosse o mês
 * atual: todo mês que não foi fixado passa a usar o novo valor.
 */
async function mudarPadrao(percentualDono: number) {
  await chamar('dono', 'put', '/api/percentual/2025-01', { percentualDono }, antes)
}

const doMes = async (mes: string) =>
  (await chamar('outra', 'get', `/api/percentual?mes=${mes}`)).percentualDono

/** O mês continua em 60/40 para os dois, inclusive no cálculo. */
async function continuaEm60(mes: string, valor: number) {
  await mudarPadrao(4000)
  // Um mês que ninguém fixou acompanha a mudança
  expect(await doMes('2025-06')).toBe(4000)
  expect(await doMes(mes)).toBe(6000)
  for (const quem of PESSOAS) {
    const resumo = await chamar(quem, 'get', `/api/resumo?mes=${mes}`)
    expect(resumo.percentualDono).toBe(6000)
    expect(resumo.minhaParte).toBe((valor * (quem === 'dono' ? 6 : 4)) / 10)
  }
}

const gasto = (data: string) => ({
  data,
  descricao: 'Mercado',
  categoria: 'Supermercado',
  formaPagamento: 'pix',
  valor: 1000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
})

describe('o percentual do mês fica fixado', () => {
  it('ao criar um lançamento', async () => {
    await chamar('dono', 'post', '/api/lancamentos', gasto('2026-10-10'))
    await continuaEm60('2026-10', 1000)
  })

  it('ao mover um lançamento para outro mês', async () => {
    const { id } = await chamar('dono', 'post', '/api/lancamentos', gasto('2026-09-10'))
    await chamar('dono', 'put', `/api/lancamentos/${id}`, gasto('2026-11-10'))
    await continuaEm60('2026-11', 1000)
  })

  it('ao gerar as contas fixas', async () => {
    await chamar('dono', 'post', '/api/contas-fixas', {
      descricao: 'Internet',
      categoria: 'Contas',
      formaPagamento: 'debito',
      valor: 500,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
      diaVencimento: 10,
      mesInicio: '2026-10',
    })
    await chamar('dono', 'get', '/api/lancamentos?mes=2026-12')
    for (const mes of ['2026-10', '2026-11', '2026-12']) await continuaEm60(mes, 500)
  })

  it('ao importar a fatura', async () => {
    const texto = [
      '"Data","Lançamento","Categoria","Tipo","Valor"',
      '"15/12/2026","LOJA INVENTADA","OUTROS","Compra à vista","R$ 10,00"',
    ].join('\n')
    const corpo = { mes: '2027-01', texto }
    const previa = await chamar('dono', 'post', '/api/importacoes/previa', corpo)
    const [{ chave }] = previa.itens as [{ chave: string }]
    await chamar('dono', 'post', '/api/importacoes', {
      ...corpo,
      itens: [{ chave, incluir: true, divisao: { tipo: 'proporcional' } }],
    })
    await continuaEm60('2027-01', 1000)
  })

  it('ao mudar o percentual do mês atual, sem alterar o anterior', async () => {
    await chamar('dono', 'post', '/api/lancamentos', gasto('2026-11-10'))
    await chamar('dono', 'put', '/api/percentual/2026-12', { percentualDono: 5500 })
    expect(await doMes('2026-11')).toBe(6000)
    await mudarPadrao(4000)
    expect(await doMes('2026-11')).toBe(6000)
    expect(await doMes('2026-12')).toBe(5500)
  })

  it('ao mudar um mês passado, o seguinte mantém o que tinha', async () => {
    await chamar('dono', 'put', '/api/percentual/2026-10', { percentualDono: 2500 })
    expect(await doMes('2026-09')).toBe(6000)
    expect(await doMes('2026-10')).toBe(2500)
    expect(await doMes('2026-11')).toBe(6000)
    await mudarPadrao(4000)
    expect(await doMes('2026-10')).toBe(2500)
    expect(await doMes('2026-11')).toBe(6000)
  })
})
