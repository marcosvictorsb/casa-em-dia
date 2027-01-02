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
  parcela: null,
  podeEditar: true,
  podeVirarContaFixa: false,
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
const descricoes = (tela: Tela) => linhas(tela).map((tr) => tr.get('.descricao').text())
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

  describe('no telefone', () => {
    it('os filtros abrem por um botão que diz qual está valendo', async () => {
      simularApi(base())
      const { tela } = await abrir('/lancamentos')
      const abrirFiltros = tela.get('.abrir-filtros')
      expect(abrirFiltros.attributes('aria-expanded')).toBe('false')
      expect(tela.get('#filtros').classes()).toContain('max-md:hidden')

      await abrirFiltros.trigger('click')
      expect(abrirFiltros.attributes('aria-expanded')).toBe('true')
      expect(tela.get('#filtros').classes()).not.toContain('max-md:hidden')

      await botao(tela, 'Só meus').trigger('click')
      expect(abrirFiltros.text()).toBe('Filtros: Só meus')
    })

    it('o modo Selecionar mostra as caixas e a barra, e cancelar limpa', async () => {
      simularApi(base())
      const { tela } = await abrir('/lancamentos')
      const barra = () => tela.get('.barra-de-selecao').classes()
      expect(barra()).toContain('max-md:hidden')

      await tela.get('.modo-selecao').trigger('click')
      expect(barra()).not.toContain('max-md:hidden')
      // O botão flutuante sai da frente da barra
      expect(tela.get('.novo-gasto').classes()).toContain('max-md:hidden')

      await tela.get('.selecionar-todos').setValue(true)
      await tela.get('.modo-selecao').trigger('click')
      expect(barra()).toContain('max-md:hidden')
      expect(tela.find('.excluir-selecionados').exists()).toBe(false)
    })
  })

  describe('tornar conta fixa', () => {
    const rota = 'POST /api/lancamentos/5/conta-fixa'
    const origem = (dados: Partial<Lancamento> = {}) =>
      gasto({
        id: 5,
        descricao: 'Internet',
        categoria: 'Outros',
        data: '2026-12-08',
        valor: 9990,
        divisao: { tipo: 'meio' },
        podeVirarContaFixa: true,
        ...dados,
      })
    const com = (item: Lancamento, rotas = {}) =>
      simularApi({
        ...base(),
        'GET /api/lancamentos?mes=2026-12': doMes([item]),
        ...rotas,
      })
    const abrirJanela = async (tela: Tela) => {
      await tela.get('.tornar-fixa').trigger('click')
    }
    const valorDe = (tela: Tela, seletor: string) =>
      (tela.get(seletor).element as HTMLInputElement).value
    const envios = (api: ReturnType<typeof simularApi>) =>
      api.mock.calls.filter(([, o]) => o?.method === 'POST')
    const texto = (tela: Tela, seletor: string) => tela.get(seletor).text().replace(/\s+/g, ' ')

    it('recarrega a lista quando o lançamento já virou conta fixa (409)', async () => {
      const api = com(origem(), { [rota]: () => json({ erro: 'Já é de conta fixa' }, 409) })
      const { tela } = await abrir('/lancamentos')
      await abrirJanela(tela)
      const listas = () =>
        api.mock.calls.filter(([url]) => url === '/api/lancamentos?mes=2026-12').length
      const antes = listas()
      await enviar(tela)
      expect(listas()).toBe(antes + 1)
    })

    it('só oferece o botão no que a API marca, com nome acessível', async () => {
      simularApi({
        ...base(),
        'GET /api/lancamentos?mes=2026-12': doMes([origem(), gasto({ id: 1 })]),
      })
      const { tela } = await abrir('/lancamentos')
      const botoes = tela.findAll('.tornar-fixa')
      expect(botoes).toHaveLength(1)
      expect(botoes[0]!.attributes('aria-label')).toBe('Tornar conta fixa: Internet')
    })

    it('abre preenchida, com pagador e início fixos, envia e recarrega', async () => {
      const api = com(origem(), { [rota]: () => json({ id: 1 }, 201) })
      const { tela } = await abrir('/lancamentos')
      await abrirJanela(tela)

      expect(valorDe(tela, '#valor')).toBe('99,90')
      expect(valorDe(tela, '#descricao')).toBe('Internet')
      expect(valorDe(tela, '#categoria')).toBe('Outros')
      expect(valorDe(tela, '#dia')).toBe('8')
      expect(texto(tela, '.pagador-fixo')).toContain('Rafa')
      expect(tela.find('input[name="pagoPor"]').exists()).toBe(false)
      expect(tela.find('#mes').exists()).toBe(false)
      expect(texto(tela, '.inicio')).toContain('Começa em: Dezembro de 2026')
      expect(texto(tela, '.aviso-origem')).toContain('a partir do mês seguinte')

      const antes = api.mock.calls.length
      await enviar(tela)
      expect(envios(api)).toHaveLength(1)
      expect(corpoDe(api, 'POST')).toEqual({
        descricao: 'Internet',
        categoria: 'Outros',
        formaPagamento: 'pix',
        valor: 9990,
        divisao: { tipo: 'meio' },
        diaVencimento: 8,
      })
      expect(tela.find('dialog').exists()).toBe(false)
      expect(api.mock.calls.slice(antes).map(([url]) => url)).toContain(
        '/api/lancamentos?mes=2026-12',
      )
    })

    it.each([
      [
        '2026-10',
        'Serão criados 2 lançamentos novos de Internet, de Novembro de 2026 a Dezembro de 2026',
      ],
      ['2026-11', 'Será criado 1 lançamento novo de Internet, em Dezembro de 2026'],
    ])('de mês passado (%s), confirma contando só os novos', async (mes, esperado) => {
      const api = com(origem({ mes }), { [rota]: () => json({ id: 1 }, 201) })
      const { tela } = await abrir('/lancamentos')
      await abrirJanela(tela)
      await enviar(tela)

      expect(texto(tela, '.confirmacao')).toContain(esperado)
      expect(texto(tela, '.confirmacao')).toContain('não foram lançados à mão')
      expect(envios(api)).toHaveLength(0)
      await enviar(tela)
      expect(envios(api)).toHaveLength(1)
    })

    it('mostra a recusa da API e mantém a janela', async () => {
      com(origem(), { [rota]: () => json({ erro: 'Já é uma conta fixa' }, 400) })
      const { tela } = await abrir('/lancamentos')
      await abrirJanela(tela)
      await enviar(tela)
      expect(tela.get('dialog [role="alert"]').text()).toBe('Já é uma conta fixa')
    })

    it.each([403, 404])('com %i, mostra a mensagem e recarrega a lista', async (status) => {
      const api = com(origem(), { [rota]: () => json({ erro: 'Não pode' }, status) })
      const { tela } = await abrir('/lancamentos')
      await abrirJanela(tela)
      await enviar(tela)
      expect(tela.get('dialog [role="alert"]').text()).toBe('Não pode')
      expect(
        api.mock.calls.filter(([url]) => url === '/api/lancamentos?mes=2026-12'),
      ).toHaveLength(2)
    })
  })

  describe('exclusão em lote', () => {
    const lote = [
      gasto({ id: 1, valor: 10010 }),
      gasto({ id: 2, descricao: 'Aluguel', valor: 20020, contaFixa: true }),
      gasto({ id: 3, descricao: 'Luz', pagoPor: 'outra', podeEditar: false }),
      gasto({ id: 'previsto-1', descricao: 'Água', previsto: true, podeEditar: false }),
    ]
    const rota = 'POST /api/lancamentos/excluir'
    const comLote = (rotas = {}) =>
      simularApi({ ...base(), 'GET /api/lancamentos?mes=2026-12': doMes(lote), ...rotas })

    const marcadas = (tela: Tela) =>
      tela.findAll('.selecionar').map((c) => (c.element as HTMLInputElement).checked)
    const barra = (tela: Tela) => tela.get('.selecao').text().replace(/\s+/g, ' ')
    const marcarTodos = (tela: Tela) => tela.get('.selecionar-todos').setValue(true)
    const confirmar = async (tela: Tela) => {
      await tela.get('.confirmar-exclusao').trigger('click')
      await flushPromises()
    }
    const envios = (api: ReturnType<typeof simularApi>) =>
      api.mock.calls.filter(([url]) => url === '/api/lancamentos/excluir')

    it('só oferece a caixa no que pode ser excluído', async () => {
      comLote()
      const { tela } = await abrir('/lancamentos')
      const comCaixa = linhas(tela)
        .filter((tr) => tr.find('.selecionar').exists())
        .map((tr) => tr.get('.descricao').text())
      expect(comCaixa).toEqual(['Aluguel', 'Mercado fictício'])
      expect(tela.find('.excluir-selecionados').exists()).toBe(false)
    })

    it('sem nada que possa ser excluído, não mostra a seleção', async () => {
      comLote({ 'GET /api/lancamentos?mes=2026-12': doMes(lote.slice(2)) })
      const { tela } = await abrir('/lancamentos')
      expect(tela.find('.selecionar-todos').exists()).toBe(false)
    })

    it('marca todos os visíveis e soma em centavos', async () => {
      comLote()
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      expect(marcadas(tela)).toEqual([true, true])
      expect(barra(tela)).toBe('2 selecionados · R$ 300,30')

      await tela.findAll('.selecionar')[0]!.setValue(false)
      expect(barra(tela)).toBe('1 selecionado · R$ 100,10')
      expect((tela.get('.selecionar-todos').element as HTMLInputElement).indeterminate).toBe(true)
    })

    it('limpa a seleção ao trocar de filtro, busca ou mês', async () => {
      comLote({ 'GET /api/lancamentos?mes=2027-01': doMes(lote, '2027-01') })
      const { tela } = await abrir('/lancamentos')

      await marcarTodos(tela)
      await botao(tela, 'Divididos').trigger('click')
      expect(marcadas(tela)).toEqual([false, false])

      await marcarTodos(tela)
      await tela.get('input[type="search"]').setValue('alu')
      expect(marcadas(tela)).toEqual([false])

      await marcarTodos(tela)
      await tela.get('[aria-label="Próximo mês"]').trigger('click')
      await flushPromises()
      expect(tela.find('.excluir-selecionados').exists()).toBe(false)
    })

    it('confirma com quantidade, total e aviso, envia uma vez, recarrega e limpa', async () => {
      let responder: (resposta: Response) => void = () => {}
      const api = comLote({ [rota]: () => new Promise<Response>((r) => (responder = r)) })
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      await tela.get('.excluir-selecionados').trigger('click')
      const janela = tela.get('dialog').text().replace(/\s+/g, ' ')
      expect(janela).toContain('2 lançamentos, total de R$ 300,30. Não dá para desfazer.')
      expect(janela).toContain('1 vem de conta fixa')
      expect(envios(api)).toHaveLength(0)

      const antes = api.mock.calls.length
      await tela.get('.confirmar-exclusao').trigger('click')
      await tela.get('.confirmar-exclusao').trigger('click')
      expect(envios(api)).toHaveLength(1)
      expect(corpoDe(api, 'POST')).toEqual({ ids: [2, 1] })

      responder(json({ excluidos: 2 }))
      await flushPromises()
      expect(tela.find('dialog').exists()).toBe(false)
      expect(marcadas(tela)).toEqual([false, false])
      expect(api.mock.calls.slice(antes).map(([url]) => url)).toContain(
        '/api/lancamentos?mes=2026-12',
      )
    })

    it('cancelar não envia e mantém a seleção', async () => {
      const api = comLote()
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      await tela.get('.excluir-selecionados').trigger('click')
      await botao(tela, 'Cancelar').trigger('click')
      expect(envios(api)).toHaveLength(0)
      expect(marcadas(tela)).toEqual([true, true])
    })

    it.each([400, 403, 404])('mostra o erro %i na janela e mantém a seleção', async (status) => {
      comLote({ [rota]: () => json({ erro: 'Nada foi excluído' }, status) })
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      await tela.get('.excluir-selecionados').trigger('click')
      await confirmar(tela)
      expect(tela.get('dialog [role="alert"]').text()).toBe('Nada foi excluído')
      expect(marcadas(tela)).toEqual([true, true])
    })

    it('depois de um 404, a janela passa a contar só o que ainda existe', async () => {
      let atuais = lote
      comLote({
        'GET /api/lancamentos?mes=2026-12': () => doMes(atuais)(),
        [rota]: () => {
          atuais = lote.slice(1)
          return json({ erro: 'Lançamento não encontrado' }, 404)
        },
      })
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      await tela.get('.excluir-selecionados').trigger('click')
      await confirmar(tela)
      expect(tela.get('dialog .quantidade').text()).toContain('1 lançamento,')
    })

    /** O 404 faz a tela recarregar com a janela aberta. */
    async function excluirERecarregar(recarga: () => Response) {
      let depois = false
      const api = comLote({
        'GET /api/lancamentos?mes=2026-12': () => (depois ? recarga() : doMes(lote)()),
        [rota]: () => {
          depois = true
          return json({ erro: 'Lançamento não encontrado' }, 404)
        },
      })
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)
      await tela.get('.excluir-selecionados').trigger('click')
      await confirmar(tela)
      return { tela, api }
    }

    it('se não sobrar nenhum marcado, explica em vez de contar zero', async () => {
      const { tela } = await excluirERecarregar(doMes(lote.slice(2)))
      const janela = tela.get('dialog')
      expect(janela.get('.sem-marcados').text()).toContain('não estão mais na lista')
      expect(janela.text()).not.toContain('0 lançamentos')
      expect(janela.text()).not.toContain('R$')
      expect(janela.find('.confirmar-exclusao').exists()).toBe(false)

      await botao(tela, 'Fechar').trigger('click')
      expect(tela.find('dialog').exists()).toBe(false)
    })

    it('se a lista não recarregar, não afirma que os marcados sumiram', async () => {
      const { tela } = await excluirERecarregar(() => new Response('', { status: 500 }))
      const janela = tela.get('dialog')
      expect(janela.get('.sem-marcados').text()).toContain('Não foi possível atualizar a lista')
      expect(janela.find('.confirmar-exclusao').exists()).toBe(false)
    })

    it('acima de 2000 marcados, desabilita, explica e não envia', { timeout: 60_000 }, async () => {
      const muitos = Array.from({ length: 2001 }, (_, i) => gasto({ id: i + 1 }))
      const api = comLote({ 'GET /api/lancamentos?mes=2026-12': doMes(muitos) })
      const { tela } = await abrir('/lancamentos')
      await marcarTodos(tela)

      const excluir = () => tela.get('.excluir-selecionados')
      expect(excluir().attributes('disabled')).toBeDefined()
      expect(excluir().attributes('aria-describedby')).toBe('limite-do-lote')
      expect(tela.get('#limite-do-lote').text().replace(/\s+/g, ' ')).toBe(
        'Dá para excluir até 2.000 lançamentos por vez. Desmarque 1 para continuar.',
      )
      await excluir().trigger('click')
      expect(tela.find('dialog').exists()).toBe(false)
      expect(envios(api)).toHaveLength(0)

      // Com exatamente 2000, o pedido pode ser feito
      await tela.get('.selecionar').setValue(false)
      expect(excluir().attributes('disabled')).toBeUndefined()
      expect(tela.find('.limite').exists()).toBe(false)
    })
  })

  it('mostra o número da parcela em reais e previstas', async () => {
    const parcela = { numero: 5, total: 10 }
    const previsto = { previsto: true, podeEditar: false, mes: '2027-01' }
    simularApi({
      ...base(),
      'GET /api/lancamentos?mes=2026-12': doMes([gasto({ id: 1, parcela }), gasto({ id: 2 })]),
      'GET /api/lancamentos?mes=2027-01': doMes(
        [
          gasto({ id: 'previsto-1', ...previsto }),
          gasto({ id: 'previsto-parcela-2', ...previsto, parcela: { numero: 6, total: 10 } }),
        ],
        '2027-01',
      ),
    })
    const { tela } = await abrir('/lancamentos')
    expect(tela.findAll('.parcela').map((p) => p.text())).toEqual(['Parcela 5/10'])

    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    const [daParcela, daConta] = linhas(tela)
    expect(daParcela!.get('.parcela').text()).toBe('Parcela 6/10')
    expect(daParcela!.text()).toContain('Previsto')
    expect(daParcela!.text()).toContain('Disponível ao importar a fatura')
    expect(daConta!.text()).toContain('Disponível quando o mês chegar')
    expect(tela.get('.aviso-previsao').text()).toContain('parcelas')
  })
})
