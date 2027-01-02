// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi } from '../testes/montar'
import { alex, base, limpo, previsao, rafa, resumo } from '../testes/resumo'

describe('PaginaResumo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('é a tela inicial, com acerto, sobra, categorias e últimos lançamentos', async () => {
    simularApi(base())
    const { tela } = await abrir('/')
    expect(limpo(tela.get('.acerto').text())).toContain('Alex te passa R$ 285,00')
    const pessoal = limpo(tela.get('.pessoal').text())
    expect(pessoal).toContain('R$ 4.000,00')
    expect(pessoal).toContain('Viagem: R$ 300,00')
    expect(limpo(tela.get('.sobra').text())).toContain('R$ 2.335,00')
    expect(pessoal).toContain('ocultos para Alex')
    expect(limpo(tela.get('.categorias').text())).toContain('ContasR$ 1.365,00')
    expect(tela.findAll('.ultimos tbody tr')).toHaveLength(4)
  })

  it('muda a visão conforme quem entrou', async () => {
    simularApi(base(alex, resumo({ eu: 'outra', podeMarcarComoPago: false })))
    const { tela } = await abrir('/')
    expect(limpo(tela.get('.acerto').text())).toContain('Você passa R$ 285,00 para Rafa')
    expect(limpo(tela.get('.categorias').text())).toContain('ContasR$ 785,00')
    expect(tela.get('.pessoal').text()).toContain('ocultos para Rafa')
  })

  it('sem salário, convida a cadastrar', async () => {
    simularApi(base(rafa, resumo({ salario: null, sobra: null })))
    const { tela } = await abrir('/')
    expect(tela.get('.sem-salario a').attributes('href')).toBe('/configuracoes')
    expect(tela.find('.sobra').exists()).toBe(false)
  })

  it('avisa quando a sobra usa o salário de outro mês', async () => {
    simularApi(base(rafa, resumo({ salarioDeMes: '2026-10' })))
    const { tela } = await abrir('/')
    expect(limpo(tela.get('.salario-repetido').text())).toContain('salário de Outubro de 2026')
    expect(tela.find('.sobra').exists()).toBe(true)
  })

  it('mostra carregando, erro e tenta de novo', async () => {
    let falhar = true
    simularApi({
      ...base(),
      'GET /api/resumo?mes=2026-12': () =>
        falhar ? new Response('', { status: 500 }) : json(resumo()),
    })
    const { tela } = await abrir('/')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
    falhar = false
    await tela.get('.tentar').trigger('click')
    expect(tela.text()).toContain('Carregando resumo...')
    await flushPromises()
    expect(tela.find('.acerto').exists()).toBe(true)
  })

  it('401 vai para /entrar sem deixar dados na tela', async () => {
    simularApi({ ...base(), 'GET /api/resumo?mes=2026-12': () => json({ erro: 'x' }, 401) })
    const { tela, router } = await abrir('/')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).toContain('Sua sessão terminou')
  })

  it('o mês escolhido vale nas outras telas, e a troca não deixa dados antigos', async () => {
    const api = simularApi(base())
    const { tela, router } = await abrir('/')
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(tela.find('.pessoal').exists()).toBe(false)
    await router.push('/acerto')
    await flushPromises()
    expect(api.mock.calls.filter(([url]) => url.startsWith('/api/resumo')).at(-1)?.[0]).toBe(
      '/api/resumo?mes=2027-01',
    )
  })

  it('em mês futuro, mostra a previsão e pede o salário daquele mês', async () => {
    simularApi(previsao())
    const { tela } = await abrir('/')
    expect(tela.find('.aviso-previsao').exists()).toBe(false)
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(tela.get('.aviso-previsao').text()).toContain('Janeiro de 2027 é uma previsão')
    const acerto = limpo(tela.get('.acerto').text())
    expect(acerto).toContain('Acerto previsto')
    expect(acerto).toContain('Alex vai te passar R$ 300,00')
    expect(acerto).not.toContain('Aguardando pagamento')
    expect(tela.get('.minha-parte h2').text()).toContain('prevista')
    expect(tela.get('.ultimos tbody .selo-previsto').text()).toBe('Previsto')
    expect(limpo(tela.get('.sem-salario').text())).toContain('Ele vale para Janeiro de 2027')
  })
})
