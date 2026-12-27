// @vitest-environment happy-dom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PaginaInicial from './PaginaInicial.vue'

describe('PaginaInicial', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('mostra que a API está conectada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"status":"ok"}')))
    const pagina = mount(PaginaInicial)
    await flushPromises()
    expect(pagina.text()).toContain('API conectada')
  })

  it('mostra o erro quando a API não responde', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sem rede')))
    const pagina = mount(PaginaInicial)
    await flushPromises()
    expect(pagina.text()).toContain('Não foi possível conectar')
  })
})
