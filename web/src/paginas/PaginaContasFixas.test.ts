// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ContaFixa } from '../lancamentos/tipos'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const alex = { nome: 'Alex', email: 'alex@exemplo.com', pessoa: 'outra' }

const conta = (dados: Partial<ContaFixa> = {}): ContaFixa => ({
  id: 1,
  descricao: 'Aluguel fictício',
  categoria: 'Moradia',
  formaPagamento: 'pix',
  valor: 100000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  diaVencimento: 5,
  mesInicio: '2026-10',
  ativa: true,
  podeEditar: true,
  minhaParte: 70000,
  ...dados,
})

const contas = [
  conta(),
  conta({ id: 2, descricao: 'Plano', pagoPor: 'outra', podeEditar: false }),
  conta({ id: 3, descricao: 'Academia', divisao: { tipo: 'soDono' }, ativa: false }),
]

const lista = (itens: ContaFixa[]) => () =>
  json({
    mes: '2026-12',
    percentualDono: 7000,
    totais: { valor: 200000, minhaParte: 140000 },
    contas: itens,
  })

const base = (quem = usuario, itens = contas) => ({
  'GET /api/eu': () => json(quem),
  'GET /api/pessoas': () =>
    json([
      { nome: 'Rafa', pessoa: 'dono' },
      { nome: 'Alex', pessoa: 'outra' },
    ]),
  'GET /api/opcoes': () =>
    json({ categorias: ['Moradia'], formasPagamento: ['cartao', 'pix', 'descontoEmFolha'] }),
  'GET /api/contas-fixas': lista(itens),
})

type Tela = Awaited<ReturnType<typeof abrir>>['tela']

const texto = (tela: Tela, seletor: string) => tela.get(seletor).text().replace(/\s+/g, ' ')
const botao = (tela: Tela, rotulo: string) =>
  tela.findAll('button').find((b) => b.text() === rotulo)!

async function preencherNova(tela: Tela, inicio?: [ano: string, mes: string]) {
  await tela.get('.nova-conta').trigger('click')
  await tela.get('#valor').setValue('1.000,00')
  await tela.get('#descricao').setValue('  Internet  ')
  await tela.get('#categoria').setValue('Moradia')
  await tela.get('#dia').setValue('31')
  if (inicio) {
    await tela.get('#ano').setValue(inicio[0])
    await tela.get('#mes').setValue(inicio[1])
  }
}

const enviar = async (tela: Tela) => {
  await tela.get('dialog form').trigger('submit')
  await flushPromises()
}

const chamadas = (api: ReturnType<typeof simularApi>, metodo: string) =>
  api.mock.calls.filter(([, o]) => o?.method === metodo)
const corpoDe = (api: ReturnType<typeof simularApi>, metodo: string) =>
  JSON.parse(String(chamadas(api, metodo)[0]?.[1]?.body))

const criar = () => json(conta({ id: 9 }), 201)

describe('PaginaContasFixas', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('abre pelo menu e mostra carregando', async () => {
    simularApi({ ...base(), 'GET /api/contas-fixas': () => new Promise(() => {}) })
    const { tela, router } = await abrir('/')
    await tela.get('a[href="/contas-fixas"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/contas-fixas')
    expect(tela.text()).toContain('Carregando contas fixas...')
  })

  it('mostra o vazio', async () => {
    simularApi(base(usuario, []))
    const { tela } = await abrir('/contas-fixas')
    expect(tela.text()).toContain('Nenhuma conta fixa cadastrada')
  })

  it('mostra o erro e tenta novamente', async () => {
    let falhar = true
    simularApi({
      ...base(),
      'GET /api/contas-fixas': () =>
        falhar ? new Response('', { status: 500 }) : lista(contas)(),
    })
    const { tela } = await abrir('/contas-fixas')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
    falhar = false
    await tela.get('.tentar').trigger('click')
    await flushPromises()
    expect(tela.findAll('tbody tr')).toHaveLength(3)
  })

  it('mostra totais, partes, situação e ações só de quem paga', async () => {
    simularApi(base())
    const { tela } = await abrir('/contas-fixas')
    expect(texto(tela, '.total')).toContain('R$ 2.000,002 contas em Dezembro de 2026')
    expect(texto(tela, '.minha')).toContain('R$ 1.400,00')
    const [aluguel, plano, academia] = tela.findAll('tbody tr')
    expect(aluguel!.text()).toContain('Dia 5')
    expect(aluguel!.get('.minha-parte').text()).toContain('70%')
    expect(aluguel!.get('.situacao').text()).toBe('Ativa')
    expect(plano!.findAll('button')).toHaveLength(0)
    expect(plano!.text()).toContain('Alex')
    expect(academia!.get('.situacao').text()).toBe('Inativa')
    expect(academia!.text()).toContain('Privado, só você vê')
    expect(academia!.find('[aria-label="Reativar Academia"]').exists()).toBe(true)
  })

  it('cria no mês atual sem pedir confirmação', async () => {
    const api = simularApi({ ...base(), 'POST /api/contas-fixas': criar })
    const { tela } = await abrir('/contas-fixas')
    await preencherNova(tela)
    await enviar(tela)

    expect(corpoDe(api, 'POST')).toEqual({
      descricao: 'Internet',
      categoria: 'Moradia',
      formaPagamento: 'pix',
      valor: 100000,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
      diaVencimento: 31,
      mesInicio: '2026-12',
    })
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('com início no passado, mostra quantos lançamentos e só cria ao confirmar', async () => {
    const api = simularApi({ ...base(), 'POST /api/contas-fixas': criar })
    const { tela } = await abrir('/contas-fixas')
    await preencherNova(tela, ['2026', '10'])
    await enviar(tela)

    expect(texto(tela, '.confirmacao')).toContain(
      'Serão criados 3 lançamentos de Internet, de Outubro de 2026 a Dezembro de 2026',
    )
    expect(chamadas(api, 'POST')).toHaveLength(0)

    await tela.get('.voltar').trigger('click')
    expect(tela.find('.confirmacao').exists()).toBe(false)
    await enviar(tela)
    await enviar(tela)
    expect(corpoDe(api, 'POST')).toMatchObject({ mesInicio: '2026-10' })
  })

  it('aceita 24 meses no passado e recusa 25', async () => {
    const api = simularApi(base())
    const { tela } = await abrir('/contas-fixas')
    await preencherNova(tela, ['2024', '11'])
    await enviar(tela)
    expect(tela.get('dialog [role="alert"]').text()).toContain('no máximo 24 meses')

    await tela.get('#mes').setValue('12')
    await enviar(tela)
    expect(texto(tela, '.confirmacao')).toContain('Serão criados 25 lançamentos')
    expect(chamadas(api, 'POST')).toHaveLength(0)
  })

  it.each(['0', '32', '1,5', ''])('não envia o dia "%s"', async (dia) => {
    const api = simularApi(base())
    const { tela } = await abrir('/contas-fixas')
    await preencherNova(tela)
    await tela.get('#dia').setValue(dia)
    await enviar(tela)
    expect(tela.get('dialog [role="alert"]').text()).toContain('de 1 a 31')
    expect(chamadas(api, 'POST')).toHaveLength(0)
  })

  it('mostra o erro 400 com os campos', async () => {
    simularApi({
      ...base(),
      'POST /api/contas-fixas': () =>
        json({ erro: 'Confira os dados da conta fixa', campos: ['diaVencimento'] }, 400),
    })
    const { tela } = await abrir('/contas-fixas')
    await preencherNova(tela)
    await enviar(tela)
    expect(tela.get('dialog [role="alert"]').text()).toBe(
      'Confira os dados da conta fixa (dia do vencimento)',
    )
  })

  it('edita mantendo o mês de início, com o aviso', async () => {
    const api = simularApi({ ...base(), 'PUT /api/contas-fixas/1': () => json(conta()) })
    const { tela } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Editar Aluguel fictício"]').trigger('click')
    expect(texto(tela, 'dialog .aviso')).toContain('valem para os próximos meses')
    expect(tela.find('#mes').exists()).toBe(false)
    await tela.get('#valor').setValue('1.100,00')
    await enviar(tela)

    expect(corpoDe(api, 'PUT')).toMatchObject({ valor: 110000, mesInicio: '2026-10' })
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('só desativa depois de confirmar', async () => {
    const api = simularApi({
      ...base(),
      'PUT /api/contas-fixas/1/ativa': () => json(conta({ ativa: false })),
    })
    const { tela } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Desativar Aluguel fictício"]').trigger('click')
    await botao(tela, 'Cancelar').trigger('click')
    expect(chamadas(api, 'PUT')).toHaveLength(0)

    await tela.get('[aria-label="Desativar Aluguel fictício"]').trigger('click')
    await tela.get('.confirmar-desativacao').trigger('click')
    await flushPromises()
    expect(corpoDe(api, 'PUT')).toEqual({ ativa: false })
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('reativa', async () => {
    const api = simularApi({ ...base(), 'PUT /api/contas-fixas/3/ativa': () => json(conta()) })
    const { tela } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Reativar Academia"]').trigger('click')
    await flushPromises()
    expect(corpoDe(api, 'PUT')).toEqual({ ativa: true })
  })

  it('mostra em qual conta está reativando', async () => {
    const paradas = [...contas, conta({ id: 4, descricao: 'Curso', ativa: false })]
    simularApi({
      ...base(usuario, paradas),
      'PUT /api/contas-fixas/3/ativa': () => new Promise(() => {}),
    })
    const { tela } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Reativar Academia"]').trigger('click')

    expect(tela.get('[aria-label="Reativando Academia"]').text()).toBe('Reativando...')
    expect(tela.get('[aria-label="Reativar Curso"]').text()).toBe('')
  })

  it.each([403, 404])('com %i, mostra a mensagem e recarrega a lista', async (status) => {
    const api = simularApi({
      ...base(),
      'PUT /api/contas-fixas/3/ativa': () => json({ erro: 'Não pode' }, status),
    })
    const { tela } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Reativar Academia"]').trigger('click')
    await flushPromises()
    expect(tela.get('[role="alert"]').text()).toBe('Não pode')
    expect(api.mock.calls.filter(([url]) => url === '/api/contas-fixas')).toHaveLength(2)
  })

  it('401 limpa a sessão e não deixa dados na tela', async () => {
    simularApi({
      ...base(alex),
      'PUT /api/contas-fixas/1/ativa': () => json({ erro: 'x' }, 401),
    })
    const { tela, router } = await abrir('/contas-fixas')
    await tela.get('[aria-label="Desativar Aluguel fictício"]').trigger('click')
    await tela.get('.confirmar-desativacao').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).toContain('Sua sessão terminou')
    expect(tela.text()).not.toContain('Aluguel')
  })
})
