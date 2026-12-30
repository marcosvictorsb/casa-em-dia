// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Lancamento } from '../lancamentos/tipos'
import { useCasa } from '../stores/casa'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const alex = { nome: 'Alex', email: 'alex@exemplo.com', pessoa: 'outra' }

const gasto = (dados: Partial<Lancamento>): Lancamento => ({
  id: 1,
  data: '2026-12-10',
  mes: '2026-12',
  descricao: 'Mercado fictício',
  categoria: 'Supermercado',
  formaPagamento: 'pix',
  valor: 10000,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  contaFixa: false,
  previsto: false,
  podeEditar: true,
  ...dados,
})

const itens = [
  gasto({ id: 1 }),
  gasto({ id: 2, descricao: 'Tênis', divisao: { tipo: 'soDono' }, formaPagamento: 'cartao' }),
  gasto({ id: 3, descricao: 'Estacionamento', divisao: { tipo: 'soOutra' } }),
  gasto({ id: 4, descricao: 'Luz', pagoPor: 'outra', podeEditar: false }),
]

const doMes = (lancamentos: Lancamento[], mes = '2026-12') => () =>
  json({ mes, percentualDono: 7000, previsao: mes > '2026-12', lancamentos })

const base = (quem = usuario) => ({
  'GET /api/eu': () => json(quem),
  'GET /api/pessoas': () =>
    json([
      { nome: 'Rafa', pessoa: 'dono' },
      { nome: 'Alex', pessoa: 'outra' },
    ]),
  'GET /api/opcoes': () =>
    json({
      categorias: ['Supermercado', 'Outros'],
      formasPagamento: ['cartao', 'pix', 'debito', 'dinheiro', 'descontoEmFolha'],
    }),
  'GET /api/lancamentos?mes=2026-12': doMes(itens),
})

type Tela = Awaited<ReturnType<typeof abrir>>['tela']

const linhas = (tela: Tela) => tela.findAll('tbody tr')
const descricoes = (tela: Tela) => linhas(tela).map((tr) => tr.get('td:nth-child(2) span').text())
const botao = (tela: Tela, texto: string) =>
  tela.findAll('button').find((b) => b.text() === texto)!

async function preencherNovo(tela: Tela, valor = '1.234,56') {
  await tela.get('.novo-gasto').trigger('click')
  await tela.get('#valor').setValue(valor)
  await tela.get('#descricao').setValue('  Feira  ')
  await tela.get('#categoria').setValue('Supermercado')
}

const enviar = async (tela: Tela) => {
  await tela.get('dialog form').trigger('submit')
  await flushPromises()
}

const corpoDe = (api: ReturnType<typeof simularApi>, metodo: string) =>
  JSON.parse(String(api.mock.calls.find(([, o]) => o?.method === metodo)?.[1]?.body))

describe('PaginaLancamentos', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('mostra carregando e depois a tabela', async () => {
    simularApi({ ...base(), 'GET /api/lancamentos?mes=2026-12': () => new Promise(() => {}) })
    const { tela } = await abrir('/lancamentos')
    expect(tela.text()).toContain('Carregando lançamentos...')
  })

  it('mostra o mês vazio', async () => {
    simularApi({ ...base(), 'GET /api/lancamentos?mes=2026-12': doMes([]) })
    const { tela } = await abrir('/lancamentos')
    expect(tela.text()).toContain('Nenhum lançamento em Dezembro de 2026')
  })

  it('mostra o erro e tenta novamente', async () => {
    let falhar = true
    simularApi({
      ...base(),
      'GET /api/lancamentos?mes=2026-12': () =>
        falhar ? new Response('', { status: 500 }) : doMes(itens)(),
    })
    const { tela } = await abrir('/lancamentos')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
    falhar = false
    await tela.get('.tentar').trigger('click')
    await flushPromises()
    expect(linhas(tela)).toHaveLength(4)
  })

  it('troca de mês', async () => {
    simularApi({ ...base(), 'GET /api/lancamentos?mes=2027-01': doMes([], '2027-01') })
    const { tela } = await abrir('/lancamentos')
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(tela.text()).toContain('Nenhum lançamento em Janeiro de 2027')
  })

  it.each([
    [usuario, 'Só meus', ['Tênis']],
    [usuario, 'De Alex', ['Estacionamento']],
    [alex, 'Só meus', ['Estacionamento']],
    [alex, 'De Rafa', ['Tênis']],
    [usuario, 'Divididos', ['Luz', 'Mercado fictício']],
    [usuario, 'Cartão', ['Tênis']],
  ])('filtro relativo a quem entrou (%#)', async (quem, filtro, esperado) => {
    simularApi(base(quem))
    const { tela } = await abrir('/lancamentos')
    await botao(tela, filtro).trigger('click')
    expect(descricoes(tela)).toEqual(esperado)
  })

  it('soma o que está na tabela e diz o que soma', async () => {
    simularApi(base())
    const { tela } = await abrir('/lancamentos')
    const resumo = () => tela.get('.resumo').text().replace(/\s+/g, ' ')
    expect(resumo()).toBe('4 lançamentos · total do mês que você vêR$ 400,00')

    await botao(tela, 'Divididos').trigger('click')
    expect(resumo()).toBe('2 de 4 lançamentos · total dos filtradosR$ 200,00')

    await tela.get('input[type="search"]').setValue('luz')
    expect(resumo()).toBe('1 de 4 lançamentos · total dos filtradosR$ 100,00')

    await tela.get('input[type="search"]').setValue('nada')
    expect(resumo()).toBe('0 de 4 lançamentos · total dos filtradosR$ 0,00')
  })

  it('ao sair, limpa o que o menu guardava da casa', async () => {
    simularApi({ ...base(), 'POST /api/logout': () => new Response(null, { status: 204 }) })
    const { tela } = await abrir('/lancamentos')
    const casa = useCasa()
    expect(tela.get('.proporcao').text()).toBe('Rafa 70% · Alex 30%')

    await botao(tela, 'Sair').trigger('click')
    await flushPromises()

    expect(casa.membros).toEqual([])
    expect(casa.percentualDono).toBeNull()
  })

  it('marca o lançamento gerado por conta fixa', async () => {
    simularApi({
      ...base(),
      'GET /api/lancamentos?mes=2026-12': doMes([gasto({ contaFixa: true }), gasto({ id: 2 })]),
    })
    const { tela } = await abrir('/lancamentos')
    expect(linhas(tela).map((tr) => tr.find('.selo-fixa').exists())).toEqual([false, true])
  })

  it('busca sem diferenciar acento', async () => {
    simularApi(base())
    const { tela } = await abrir('/lancamentos')
    await tela.get('input[type="search"]').setValue('tenis')
    expect(descricoes(tela)).toEqual(['Tênis'])
    await tela.get('input[type="search"]').setValue('nada')
    expect(tela.text()).toContain('Nenhum lançamento encontrado')
  })

  it('só oferece editar e excluir a quem pagou, e marca o que é privado', async () => {
    simularApi(base())
    const { tela } = await abrir('/lancamentos')
    const [luz, estacionamento, tenis] = linhas(tela)
    expect(luz!.findAll('button')).toHaveLength(0)
    expect(estacionamento!.findAll('button')).toHaveLength(2)
    expect(estacionamento!.text()).not.toContain('Privado')
    expect(tenis!.text()).toContain('Privado, só você vê')
  })

  it.each([
    [usuario, ['R$ 70,0070%', 'R$ 0,000%', 'R$ 100,00100%', 'R$ 70,0070%']],
    [alex, ['R$ 30,0030%', 'R$ 100,00100%', 'R$ 0,000%', 'R$ 30,0030%']],
  ])('mostra a parte de quem está logado', async (quem, esperado) => {
    simularApi(base(quem as typeof usuario))
    const { tela } = await abrir('/lancamentos')
    const partes = tela.findAll('.minha-parte').map((td) => td.text().replace(/\s+/g, ' '))
    expect(partes).toEqual(esperado)
  })

  it('mostra a prévia e cria com o valor em centavos', async () => {
    const api = simularApi({
      ...base(),
      'POST /api/lancamentos': () => json(gasto({ id: 9 }), 201),
    })
    const { tela } = await abrir('/lancamentos')
    await preencherNovo(tela, '100,00')
    expect(tela.get('.previa').text()).toContain('Rafa R$\u00a070,00, Alex R$\u00a030,00')
    await enviar(tela)

    expect(corpoDe(api, 'POST')).toEqual({
      data: '2026-12-27',
      mes: '2026-12',
      descricao: 'Feira',
      categoria: 'Supermercado',
      formaPagamento: 'cartao',
      valor: 10000,
      pagoPor: 'dono',
      divisao: { tipo: 'proporcional' },
    })
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('envia o mês de referência escolhido e vai para ele', async () => {
    const api = simularApi({
      ...base(),
      'GET /api/lancamentos?mes=2027-01': doMes([], '2027-01'),
      'POST /api/lancamentos': () => json(gasto({ mes: '2027-01' }), 201),
    })
    const { tela } = await abrir('/lancamentos')
    await preencherNovo(tela)
    await tela.get('#outro-mes').setValue(true)
    await tela.get('#ano').setValue('2027')
    await tela.get('#mes').setValue('01')
    await flushPromises()
    await enviar(tela)

    expect(corpoDe(api, 'POST')).toMatchObject({ mes: '2027-01', valor: 123456 })
    expect(tela.text()).toContain('Nenhum lançamento em Janeiro de 2027')
  })

  it('não envia partes personalizadas que não somam o total', async () => {
    const api = simularApi(base())
    const { tela } = await abrir('/lancamentos')
    await preencherNovo(tela, '100,00')
    await tela.get('input[value="personalizado"]').setValue(true)
    await tela.get('#parte-dono').setValue('10,00')
    await enviar(tela)

    expect(tela.get('dialog [role="alert"]').text()).toContain('devem somar o total')
    expect(api.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false)
  })

  it('mostra o erro 400 da API com os campos', async () => {
    simularApi({
      ...base(),
      'POST /api/lancamentos': () =>
        json({ erro: 'Confira os dados do lançamento', campos: ['descricao'] }, 400),
    })
    const { tela } = await abrir('/lancamentos')
    await preencherNovo(tela)
    await enviar(tela)
    expect(tela.get('dialog [role="alert"]').text()).toBe(
      'Confira os dados do lançamento (descrição)',
    )
  })

  it('edita substituindo tudo, com o mês', async () => {
    const api = simularApi({ ...base(), 'PUT /api/lancamentos/2': () => json(itens[1]) })
    const { tela } = await abrir('/lancamentos')
    await tela.get('[aria-label="Editar Tênis"]').trigger('click')
    expect((tela.get('#valor').element as HTMLInputElement).value).toBe('100,00')
    await enviar(tela)

    expect(corpoDe(api, 'PUT')).toMatchObject({
      mes: '2026-12',
      valor: 10000,
      divisao: { tipo: 'soDono' },
    })
  })

  it('só exclui depois de confirmar', async () => {
    const api = simularApi({
      ...base(),
      'DELETE /api/lancamentos/2': () => new Response(null, { status: 204 }),
    })
    const excluiu = () => api.mock.calls.some(([, o]) => o?.method === 'DELETE')
    const { tela } = await abrir('/lancamentos')

    await tela.get('[aria-label="Excluir Tênis"]').trigger('click')
    await botao(tela, 'Cancelar').trigger('click')
    expect(excluiu()).toBe(false)

    await tela.get('[aria-label="Excluir Tênis"]').trigger('click')
    await tela.get('.confirmar-exclusao').trigger('click')
    await flushPromises()
    expect(excluiu()).toBe(true)
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it.each([
    ['ao carregar', { 'GET /api/lancamentos?mes=2026-12': () => json({ erro: 'x' }, 401) }, false],
    ['ao salvar', { 'POST /api/lancamentos': () => json({ erro: 'x' }, 401) }, true],
  ])('401 %s limpa a sessão e vai para /entrar', async (_caso, rotas, salvar) => {
    simularApi({ ...base(), ...rotas })
    const { tela, router } = await abrir('/lancamentos')
    if (salvar) {
      await preencherNovo(tela)
      await enviar(tela)
    }
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).toContain('Sua sessão terminou')
    expect(tela.text()).not.toContain('Mercado fictício')
  })

  it('sai pelo menu e não guarda o usuário', async () => {
    simularApi({ ...base(), 'POST /api/logout': () => new Response(null, { status: 204 }) })
    const { tela, router } = await abrir('/lancamentos')
    await botao(tela, 'Sair').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).not.toContain('Rafa')
    await router.push('/lancamentos')
    expect(router.currentRoute.value.path).toBe('/entrar')
  })

  it('continua logado se a saída falhar', async () => {
    simularApi(base())
    const { tela, router } = await abrir('/lancamentos')
    await botao(tela, 'Sair').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/lancamentos')
    expect(tela.get('aside [role="alert"]').text()).toContain('Não foi possível conectar')
  })

  it('em mês futuro, marca os previstos e não oferece editar nem excluir', async () => {
    const previsto = gasto({
      id: 'previsto-1',
      mes: '2027-01',
      data: '2027-01-05',
      descricao: 'Aluguel',
      contaFixa: true,
      previsto: true,
      podeEditar: false,
    })
    simularApi({ ...base(), 'GET /api/lancamentos?mes=2027-01': doMes([previsto], '2027-01') })
    const { tela } = await abrir('/lancamentos')
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(tela.get('.aviso-previsao').text()).toContain('os valores podem mudar')
    const linha = linhas(tela)[0]!
    expect(linha.get('.selo-previsto').text()).toBe('Previsto')
    expect(linha.findAll('button')).toHaveLength(0)
    expect(linha.text()).toContain('Disponível quando o mês chegar')
    expect(linha.text()).not.toContain('Só quem pagou altera')
    expect(tela.get('.resumo').text()).toContain('total previsto do mês')
  })

  it('em mês futuro, deixa editar e excluir o que foi importado da fatura', async () => {
    const importado = gasto({ id: 7, mes: '2027-01', formaPagamento: 'cartao' })
    simularApi({ ...base(), 'GET /api/lancamentos?mes=2027-01': doMes([importado], '2027-01') })
    const { tela } = await abrir('/lancamentos')
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(linhas(tela)[0]!.findAll('button')).toHaveLength(2)
    await tela.get('[aria-label="Editar Mercado fictício"]').trigger('click')
    expect(tela.find('dialog form').exists()).toBe(true)
  })
})
