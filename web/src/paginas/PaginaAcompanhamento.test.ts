// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Acompanhamento } from '../lancamentos/tipos'
import { abrir, json, simularApi } from '../testes/montar'
import { alex, base, limpo, rafa } from '../testes/resumo'

const mes = (nome: string, extra: Partial<Acompanhamento['meses'][number]> = {}) => ({
  mes: nome,
  previsao: false,
  vazio: false,
  minhaParte: 136500,
  sobra: 233500 as number | null,
  salarioDeMes: null as string | null,
  ...extra,
})

const dados = (extra: Partial<Acompanhamento> = {}): Acompanhamento => ({
  mes: '2026-12',
  eu: 'dono',
  meses: [
    mes('2026-07', { vazio: true, minhaParte: 0, sobra: null }),
    mes('2026-08', { sobra: null }),
    mes('2026-09', { sobra: -50000, salarioDeMes: '2026-07' }),
    mes('2026-10'),
    mes('2026-11'),
    mes('2026-12'),
  ],
  origem: { contasFixas: 136500, cartao: -3000, outros: 0 },
  parcelas: [
    { mes: '2027-01', total: 20000 },
    { mes: '2027-02', total: 10000 },
  ],
  categorias: [{ categoria: 'Moradia', atual: 80500, anterior: 70000 }],
  ...extra,
})

const vazios = dados({
  meses: ['07', '08', '09', '10', '11', '12'].map((m) =>
    mes(`2026-${m}`, { vazio: true, minhaParte: 0, sobra: null }),
  ),
  origem: { contasFixas: 0, cartao: 0, outros: 0 },
  parcelas: [{ mes: '2027-01', total: 0 }],
  categorias: [],
})

const ROTA = 'GET /api/acompanhamento?mes=2026-12'
const api = (resposta: Acompanhamento = dados(), quem = rafa) => ({
  ...base(quem),
  [ROTA]: () => json(resposta),
})

describe('PaginaAcompanhamento', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('mostra os quatro gráficos com os valores em texto', async () => {
    simularApi(api())
    const { tela } = await abrir('/acompanhamento')

    const meses = tela.findAll('.seis-meses .mes').map((item) => limpo(item.text()))
    expect(meses).toHaveLength(6)
    expect(meses[5]).toContain('Dezembro 2026')
    expect(meses[5]).toContain('Minha parteR$ 1.365,00')
    expect(meses[5]).toContain('Minha sobraR$ 2.335,00')
    expect(limpo(tela.get('.origem').text())).toContain('Contas fixasR$ 1.365,00')
    expect(limpo(tela.get('.parcelas').text())).toContain('Janeiro 2027R$ 200,00')
    const categorias = limpo(tela.get('.categorias').text())
    expect(categorias).toContain('Dezembro 2026R$ 805,00')
    expect(categorias).toContain('Novembro 2026R$ 700,00')
    expect(tela.get('.seis-meses').text()).toContain('Só você vê a sua sobra')
    expect(tela.get('.seis-meses').text()).toContain('Alex não vê a sua sobra')
  })

  it('avisa quando a sobra usa o salário de outro mês', async () => {
    simularApi(api())
    const { tela } = await abrir('/acompanhamento')
    const avisos = tela.findAll('.salario-repetido').map((aviso) => aviso.text())
    expect(avisos).toEqual(['Com o salário de Julho de 2026, o último informado.'])
  })

  it('mês vazio não ganha valores, e sem salário não há sobra', async () => {
    simularApi(api())
    const { tela } = await abrir('/acompanhamento')
    const [vazio, semSalario] = tela.findAll('.seis-meses .mes')

    expect(vazio!.text()).toContain('Sem lançamentos neste mês')
    expect(vazio!.find('.linha').exists()).toBe(false)
    expect(semSalario!.findAll('.linha')).toHaveLength(1)
    expect(semSalario!.text()).toContain('salário não informado')
  })

  it('valores negativos crescem para o outro lado do zero, sem sair da barra', async () => {
    simularApi(api())
    const { tela } = await abrir('/acompanhamento')

    expect(limpo(tela.findAll('.seis-meses .mes')[2]!.text())).toContain('-R$ 500,00')
    expect(tela.findAll('.seis-meses .mes')[2]!.text()).toContain('Falta dinheiro')
    expect(limpo(tela.get('.origem').text())).toContain('-R$ 30,00')
    const barras = tela.findAll('.barra').map((barra) => barra.element as HTMLElement)
    for (const { style } of barras) {
      const inicio = parseFloat(style.left)
      expect(inicio).toBeGreaterThanOrEqual(0)
      expect(inicio + parseFloat(style.width)).toBeLessThanOrEqual(100.001)
    }
    expect(tela.find('.origem .zero').exists()).toBe(true)
    expect(tela.find('.parcelas .zero').exists()).toBe(false)
  })

  it('marca o mês previsto', async () => {
    const resposta = dados()
    resposta.meses[5]!.previsao = true
    simularApi(api(resposta))
    const { tela } = await abrir('/acompanhamento')

    expect(tela.findAll('.seis-meses .mes')[5]!.find('.selo-previsto').exists()).toBe(true)
    expect(tela.findAll('.selo-previsto')).toHaveLength(1)
    expect(tela.find('.aviso-previsao').exists()).toBe(true)
  })

  it('sem nada lançado, cada gráfico diz que está vazio', async () => {
    simularApi(api(vazios, alex))
    const { tela } = await abrir('/acompanhamento')

    expect(tela.find('.linha').exists()).toBe(false)
    expect(tela.get('.origem').text()).toContain('Nenhum gasto seu')
    expect(tela.get('.parcelas').text()).toContain('Nenhuma parcela futura')
    expect(tela.get('.categorias').text()).toContain('Nenhum gasto seu')
    expect(tela.get('.seis-meses').text()).toContain('Rafa não vê a sua sobra')
  })

  it('mostra carregando, erro e tenta de novo', async () => {
    let falhar = true
    simularApi({
      ...base(),
      [ROTA]: () => (falhar ? new Response('', { status: 500 }) : json(dados())),
    })
    const { tela } = await abrir('/acompanhamento')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
    falhar = false
    await tela.get('.tentar').trigger('click')
    expect(tela.text()).toContain('Carregando acompanhamento...')
    await flushPromises()
    expect(tela.find('.seis-meses').exists()).toBe(true)
  })

  it('ao trocar de mês, pede o novo e não deixa o anterior na tela', async () => {
    const chamadas = simularApi(api())
    const { tela } = await abrir('/acompanhamento')
    await tela.get('[aria-label="Mês anterior"]').trigger('click')
    await flushPromises()

    expect(chamadas.mock.calls.some(([url]) => url === '/api/acompanhamento?mes=2026-11')).toBe(true)
    expect(tela.find('.seis-meses').exists()).toBe(false)
  })
})
