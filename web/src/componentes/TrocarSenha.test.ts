// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi } from '../testes/montar'
import { alex, base, rafa } from '../testes/resumo'

const trocada = () => new Response(null, { status: 204 })

async function abrirCom(extra = {}, quem = rafa) {
  // Sem as rotas do mês: o bloco da senha não depende delas
  const api = simularApi({ ...base(quem), 'POST /api/senha': trocada, ...extra })
  const { tela, router } = await abrir('/configuracoes')
  const campos = () =>
    tela.findAll<HTMLInputElement>('.senha fieldset input').map((campo) => campo.element.value)
  const enviar = async (
    atual = 'senha-antiga-1',
    nova = 'senha-nova-123',
    confirmacao = nova,
  ) => {
    await tela.get('#senha-atual').setValue(atual)
    await tela.get('#nova-senha').setValue(nova)
    await tela.get('#confirmacao-da-senha').setValue(confirmacao)
    await tela.get('.senha form').trigger('submit')
    await flushPromises()
  }
  const trocas = () => api.mock.calls.filter(([url]) => url === '/api/senha')
  return { api, tela, router, campos, enviar, trocas }
}

describe('TrocarSenha', () => {
  afterEach(() => vi.unstubAllGlobals())

  it.each([rafa, alex])('$nome troca a senha, limpa os campos e avisa', async (quem) => {
    const { tela, router, campos, enviar, trocas } = await abrirCom({}, quem)
    expect(tela.get<HTMLInputElement>('[autocomplete="username"]').element.value).toBe(quem.email)
    await enviar()

    expect(trocas()).toHaveLength(1)
    expect(JSON.parse(String(trocas()[0]![1]?.body))).toEqual({
      senhaAtual: 'senha-antiga-1',
      novaSenha: 'senha-nova-123',
    })
    expect(campos()).toEqual(['', '', ''])
    expect(tela.get('.senha [role="status"]').text()).toBe('Senha trocada.')
    expect(router.currentRoute.value.path).toBe('/configuracoes')

    await tela.get('#senha-atual').setValue('x')
    expect(tela.find('.senha [role="status"]').exists()).toBe(false)
  })

  it.each([
    ['', 'senha-nova-123', 'senha-nova-123', 'Informe a senha atual'],
    ['antiga', 'curta', 'curta', 'de 10 a 200'],
    ['antiga', 'a'.repeat(201), 'a'.repeat(201), 'de 10 a 200'],
    ['antiga', 'senha-nova-123', 'senha-nova-124', 'não é igual'],
  ])('não envia o que está inválido (%#)', async (atual, nova, confirmacao, mensagem) => {
    const { tela, enviar, trocas } = await abrirCom()
    await enviar(atual, nova, confirmacao)

    expect(tela.get('.senha [role="alert"]').text()).toContain(mensagem)
    expect(trocas()).toHaveLength(0)
  })

  it('usa o autocomplete certo e mostra ou oculta cada senha', async () => {
    const { tela } = await abrirCom()
    const atributos = tela.findAll('.senha fieldset input').map((c) => c.attributes('autocomplete'))
    expect(atributos).toEqual(['current-password', 'new-password', 'new-password'])

    await tela.get('button[aria-controls="nova-senha"]').trigger('click')
    expect(tela.get('#nova-senha').attributes('type')).toBe('text')
    expect(tela.get('#senha-atual').attributes('type')).toBe('password')
    await tela.get('button[aria-controls="nova-senha"]').trigger('click')
    expect(tela.get('#nova-senha').attributes('type')).toBe('password')
  })

  it('não envia duas vezes', async () => {
    let responder: (resposta: Response) => void = () => {}
    const { tela, enviar, trocas } = await abrirCom({
      'POST /api/senha': () => new Promise<Response>((resolver) => (responder = resolver)),
    })
    await enviar()
    await tela.get('.senha form').trigger('submit')

    const botao = tela.get('.senha button[type="submit"]')
    expect(botao.text()).toBe('Trocando...')
    expect(botao.attributes('disabled')).toBeDefined()
    expect(trocas()).toHaveLength(1)
    responder(trocada())
    await flushPromises()
  })

  it.each([
    [400, 'Senha atual incorreta'],
    [403, 'Pedido recusado'],
    [429, 'Muitas tentativas. Aguarde alguns minutos.'],
  ])('mostra o erro %i, continua logado e limpa os campos', async (status, mensagem) => {
    const { tela, router, campos, enviar } = await abrirCom({
      'POST /api/senha': () => json({ erro: mensagem }, status),
    })
    await enviar()

    expect(tela.get('.senha [role="alert"]').text()).toBe(mensagem)
    expect(tela.find('.senha [role="status"]').exists()).toBe(false)
    expect(campos()).toEqual(['', '', ''])
    expect(router.currentRoute.value.path).toBe('/configuracoes')
  })

  it.each([
    ['Muitas tentativas. Entre novamente.', 'Muitas tentativas. Entre novamente.'],
    ['Faça login para continuar', 'Sua sessão terminou. Entre novamente.'],
  ])('401 "%s" volta ao login com a mensagem', async (daApi, naTela) => {
    const { tela, router, enviar } = await abrirCom({
      'POST /api/senha': () => json({ erro: daApi }, 401),
    })
    await enviar()

    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.get('[role="alert"]').text()).toBe(naTela)
  })

  it('não troca a senha se outra conta entrou em outra aba', async () => {
    let quem = rafa
    const { tela, campos, enviar, trocas } = await abrirCom({
      'GET /api/eu': () => json(quem),
    })
    quem = alex
    await enviar()

    expect(trocas()).toHaveLength(0)
    expect(tela.get('.troca-de-conta').text()).toContain('agora você está como Alex')
    expect(campos()).toEqual(['', '', ''])
  })
})
