// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const logado = { 'GET /api/eu': () => json(usuario) }

describe('PaginaInicial', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('mostra o nome do usuário e que a API está conectada', async () => {
    simularApi({ ...logado, 'GET /api/health': () => json({ status: 'ok' }) })
    const { tela } = await abrir('/')
    expect(tela.text()).toContain('Rafa')
    expect(tela.text()).toContain('API conectada')
  })

  it('mostra o erro quando a API não responde', async () => {
    simularApi(logado)
    const { tela } = await abrir('/')
    expect(tela.text()).toContain('Não foi possível conectar à API')
  })

  it('sai e volta para /entrar sem guardar o usuário', async () => {
    simularApi({ ...logado, 'POST /api/logout': () => new Response(null, { status: 204 }) })
    const { tela, router } = await abrir('/')
    await tela.get('button').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).not.toContain('Rafa')
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/entrar')
  })

  it('continua logado se a saída falhar', async () => {
    simularApi(logado)
    const { tela, router } = await abrir('/')
    await tela.get('button').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
  })
})
