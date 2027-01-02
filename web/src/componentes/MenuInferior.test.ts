// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const base = {
  'GET /api/eu': () => json(usuario),
  'GET /api/pessoas': () =>
    json([
      { nome: 'Rafa', pessoa: 'dono' },
      { nome: 'Alex', pessoa: 'outra' },
    ]),
}

type Tela = Awaited<ReturnType<typeof abrir>>['tela']
const menu = (tela: Tela) => tela.find('.menu-mais')
const abrirMais = async (tela: Tela) => {
  await tela.get('.menu-inferior .mais').trigger('click')
  await flushPromises()
}

describe('MenuInferior', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('tem Resumo, Lançamentos, Acerto e Mais', async () => {
    simularApi(base)
    const { tela } = await abrir('/lancamentos')
    const itens = tela.findAll('.menu-inferior > *').map((item) => item.text())
    expect(itens).toEqual(['Resumo', 'Lançamentos', 'Acerto', 'Mais'])
    expect(menu(tela).exists()).toBe(false)
  })

  it('em Mais, leva às outras telas e fecha', async () => {
    simularApi(base)
    const { tela, router } = await abrir('/lancamentos')
    await abrirMais(tela)
    const links = menu(tela).findAll('a')
    expect(links.map((a) => a.attributes('href'))).toEqual([
      '/acompanhamento',
      '/contas-fixas',
      '/importar-fatura',
      '/configuracoes',
    ])

    await links[1]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/contas-fixas')
    expect(menu(tela).exists()).toBe(false)
    expect(tela.get('.menu-inferior .mais').classes()).toContain('bg-primaria-suave')
  })

  it('fecha pelo botão', async () => {
    simularApi(base)
    const { tela } = await abrir('/lancamentos')
    await abrirMais(tela)
    await menu(tela).get('[aria-label="Fechar"]').trigger('click')
    expect(menu(tela).exists()).toBe(false)
  })

  it('sai pelo menu Mais', async () => {
    const api = simularApi({ ...base, 'POST /api/logout': () => new Response(null, { status: 204 }) })
    const { tela, router } = await abrir('/lancamentos')
    await abrirMais(tela)
    await menu(tela).get('.sair').trigger('click')
    await flushPromises()

    expect(api.mock.calls.some(([url]) => url === '/api/logout')).toBe(true)
    expect(router.currentRoute.value.path).toBe('/entrar')
  })

  it('mostra no próprio menu o erro ao sair', async () => {
    simularApi(base)
    const { tela } = await abrir('/lancamentos')
    await abrirMais(tela)
    await menu(tela).get('.sair').trigger('click')
    await flushPromises()
    expect(menu(tela).get('[role="alert"]').text()).toContain('Não foi possível conectar')
  })
})
