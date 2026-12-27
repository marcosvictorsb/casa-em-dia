// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const semSessao = () => json({ erro: 'Faça login para continuar' }, 401)

async function preencher(tela: Awaited<ReturnType<typeof abrir>>['tela']) {
  await tela.get('#email').setValue(' rafa@exemplo.com ')
  await tela.get('#senha').setValue('senha-ficticia')
  await tela.get('form').trigger('submit')
}

describe('PaginaEntrar', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('entra e vai para a página inicial com o nome', async () => {
    const api = simularApi({
      'GET /api/eu': semSessao,
      'POST /api/login': () => json(usuario),
    })
    const { tela, router } = await abrir('/entrar')
    await preencher(tela)
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/')
    expect(tela.text()).toContain('Rafa')
    const login = api.mock.calls.find(([url]) => url === '/api/login')
    expect(JSON.parse(String(login?.[1]?.body))).toEqual({
      email: 'rafa@exemplo.com',
      senha: 'senha-ficticia',
    })
  })

  it('mostra o carregando e não envia duas vezes', async () => {
    let responder: (resposta: Response) => void = () => {}
    const api = simularApi({
      'GET /api/eu': semSessao,
      'POST /api/login': () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    const { tela } = await abrir('/entrar')
    await preencher(tela)
    await tela.get('form').trigger('submit')

    const botao = tela.get('button[type="submit"]')
    expect(botao.text()).toBe('Entrando...')
    expect(botao.attributes('disabled')).toBeDefined()
    expect(api.mock.calls.filter(([url]) => url === '/api/login')).toHaveLength(1)

    responder(json(usuario))
    await flushPromises()
  })

  it.each([
    [401, 'E-mail ou senha incorretos'],
    [429, 'Muitas tentativas. Aguarde alguns minutos.'],
    [400, 'Informe e-mail e senha'],
  ])('mostra a mensagem da API no erro %i', async (status, mensagem) => {
    simularApi({
      'GET /api/eu': semSessao,
      'POST /api/login': () => json({ erro: mensagem }, status),
    })
    const { tela, router } = await abrir('/entrar')
    await preencher(tela)
    await flushPromises()

    expect(tela.get('[role="alert"]').text()).toBe(mensagem)
    expect(router.currentRoute.value.path).toBe('/entrar')
  })

  it.each([
    ['sem rede', undefined],
    ['erro do servidor', () => new Response('', { status: 500 })],
  ])('avisa quando há %s', async (_caso, login) => {
    simularApi({ 'GET /api/eu': semSessao, ...(login && { 'POST /api/login': login }) })
    const { tela } = await abrir('/entrar')
    await preencher(tela)
    await flushPromises()

    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
  })

  it('não chama a API com os campos vazios', async () => {
    const api = simularApi({ 'GET /api/eu': semSessao })
    const { tela } = await abrir('/entrar')
    await tela.get('form').trigger('submit')

    expect(tela.get('[role="alert"]').text()).toBe('Informe e-mail e senha')
    expect(api).toHaveBeenCalledTimes(1)
  })

  it('mostra e oculta a senha', async () => {
    simularApi({ 'GET /api/eu': semSessao })
    const { tela } = await abrir('/entrar')
    await tela.get('button[aria-controls="senha"]').trigger('click')
    expect(tela.get('#senha').attributes('type')).toBe('text')
  })
})
