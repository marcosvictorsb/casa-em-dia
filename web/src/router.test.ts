// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi, usuario } from './testes/montar'

describe('guarda de rota', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each(['/', '/nao-existe'])('sem sessão, %s vai para /entrar', async (caminho) => {
    simularApi({ 'GET /api/eu': () => json({ erro: 'Faça login para continuar' }, 401) })
    const { router, tela } = await abrir(caminho)
    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.find('[role="alert"]').exists()).toBe(false)
  })

  it('logado não fica em /entrar', async () => {
    simularApi({ 'GET /api/eu': () => json(usuario) })
    const { router } = await abrir('/entrar')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('com a API fora do ar, vai para /entrar e avisa', async () => {
    simularApi({})
    const { router, tela } = await abrir('/')
    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
  })
})
