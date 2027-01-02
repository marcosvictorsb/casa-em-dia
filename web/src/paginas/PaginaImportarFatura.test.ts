// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemDaPrevia } from '../lancamentos/tipos'
import { abrir, json, simularApi, usuario } from '../testes/montar'

const alex = { nome: 'Alex', email: 'alex@exemplo.com', pessoa: 'outra' }

const item = (chave: string, dados: Partial<ItemDaPrevia> = {}): ItemDaPrevia => ({
  chave,
  data: '2026-12-10',
  descricao: `Loja ${chave}`,
  categoria: 'Compras',
  parcela: null,
  valor: 10000,
  divisao: { tipo: 'soDono' },
  jaImportado: false,
  parcelaPrevista: null,
  ...dados,
})

const ITENS = [
  item('a'),
  item('b', { valor: 5001, divisao: { tipo: 'meio' }, parcela: { numero: 4, total: 10 } }),
  item('c', { valor: -2000 }),
  item('d', { valor: 7000, jaImportado: true }),
]

const previa = (itens = ITENS) => () =>
  json({ mes: '2026-12', percentualDono: 7000, ignorados: 0, itens })

const base = (quem = usuario) => ({
  'GET /api/eu': () => json(quem),
  'GET /api/pessoas': () =>
    json([
      { nome: 'Rafa', pessoa: 'dono' },
      { nome: 'Alex', pessoa: 'outra' },
    ]),
  'POST /api/importacoes/previa': previa(),
  'POST /api/importacoes': () => json({ mes: '2026-12', importados: 3, jaImportados: 0 }, 201),
})

type Tela = Awaited<ReturnType<typeof abrir>>['tela']

async function escolher(tela: Tela, arquivo = new File(['conteudo ficticio'], 'fatura.csv')) {
  const campo = tela.get('input[type="file"]')
  Object.defineProperty(campo.element, 'files', { value: [arquivo], configurable: true })
  await campo.trigger('change')
}

async function revisar(tela: Tela) {
  await escolher(tela)
  await tela.get('form').trigger('submit')
  await flushPromises()
}

const texto = (tela: Tela, seletor: string) => tela.get(seletor).text().replace(/\s+/g, ' ')
const linhas = (tela: Tela) => tela.findAll('tbody tr')
const marcada = (tela: Tela, linha: number) =>
  linhas(tela)[linha]!.find<HTMLInputElement>('input[type="radio"]:checked').element.value
const caixa = (tela: Tela, linha: number) =>
  linhas(tela)[linha]!.get<HTMLInputElement>('.incluir').element

const corpoDe = (api: ReturnType<typeof simularApi>, url: string) =>
  JSON.parse(String(api.mock.calls.find(([u, o]) => u === url && o?.method === 'POST')?.[1]?.body))

const gravou = (api: ReturnType<typeof simularApi>) =>
  api.mock.calls.some(([u]) => u === '/api/importacoes')

describe('PaginaImportarFatura', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('envia o mês escolhido e o texto do arquivo', async () => {
    const api = simularApi(base())
    const { tela } = await abrir('/importar-fatura')
    await tela.findAll('.mes-da-fatura')[2]!.trigger('click')
    await revisar(tela)

    expect(corpoDe(api, '/api/importacoes/previa')).toEqual({
      mes: '2027-01',
      texto: 'conteudo ficticio',
    })
  })

  it('mostra os itens, trava o já importado e soma só o marcado', async () => {
    simularApi(base())
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)

    expect(linhas(tela)).toHaveLength(4)
    expect([0, 1, 2, 3].map((i) => caixa(tela, i).checked)).toEqual([true, true, true, false])
    expect(caixa(tela, 3).disabled).toBe(true)
    expect(linhas(tela)[3]!.findAll('input[type="radio"]')).toHaveLength(0)
    expect(linhas(tela)[1]!.text()).toContain('4/10')
    expect(linhas(tela)[2]!.text()).toContain('Estorno ou crédito')
    expect(tela.get('.aviso-conta-fixa').text()).toContain('YouTube')
    // 100,00 só do Rafa + 50,01 meio a meio - 20,00 de estorno
    expect(texto(tela, '.parte-dono')).toBe('R$ 105,00')
    expect(texto(tela, '.parte-outra')).toBe('R$ 25,01')
    expect(texto(tela, '.total')).toContain('3 itens, R$ 130,01')
    expect(texto(tela, '.total')).toContain('Total da fatura: R$ 200,01')

    await linhas(tela)[2]!.get('.incluir').setValue(false)
    expect(texto(tela, '.parte-dono')).toBe('R$ 125,00')
  })

  it('avisa a parcela já prevista e a que está em dúvida', async () => {
    const parcela = { numero: 5, total: 10 }
    const personalizado = { tipo: 'personalizado' as const, parteDono: 4000, parteOutra: 6000 }
    const api = simularApi({
      ...base(),
      'POST /api/importacoes/previa': previa([
        item('a', { parcela, divisao: { tipo: 'meio' }, parcelaPrevista: 'confirmada' }),
        item('b', { parcela, parcelaPrevista: 'emDuvida' }),
        item('c'),
        item('d', { parcela, divisao: personalizado, parcelaPrevista: 'confirmada' }),
        item('e', { parcela, jaImportado: true, parcelaPrevista: 'confirmada' }),
      ]),
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    const aviso = (i: number) => linhas(tela)[i]!.find('.parcela-prevista')

    expect(aviso(0).text()).toBe('Já prevista: mesma categoria e divisão')
    expect(marcada(tela, 0)).toBe('meio')
    expect(aviso(1).text()).toBe('Parecida com mais de uma compra: confira a divisão')
    expect(aviso(2).exists()).toBe(false)
    expect(aviso(4).exists()).toBe(false)
    expect(linhas(tela)[3]!.get('.personalizada').text()).toBe('Valor personalizado')

    await tela.get('.confirmar').trigger('click')
    await flushPromises()
    expect(corpoDe(api, '/api/importacoes').itens[3].divisao).toEqual(personalizado)
  })

  it('muda a divisão por item e em massa, sem tocar no travado', async () => {
    const api = simularApi(base())
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)

    await linhas(tela)[0]!.get('input[value="soOutra"]').setValue(true)
    expect(texto(tela, '.parte-outra')).toBe('R$ 125,01')

    await tela.get('.selecionar-todos').setValue(true)
    expect(texto(tela, '.quantos')).toBe('3 selecionados')
    await tela
      .findAll('.em-massa button')
      .find((b) => b.text().startsWith('Proporcional'))!
      .trigger('click')
    expect([0, 1, 2].map((i) => marcada(tela, i))).toEqual(Array(3).fill('proporcional'))

    await tela.get('.selecionar-todos').setValue(false)
    await linhas(tela)[1]!.get('.selecionar').setValue(true)
    await tela.get('.excluir-selecionados').trigger('click')
    await tela.get('.confirmar').trigger('click')
    await flushPromises()

    const proporcional = { tipo: 'proporcional' }
    expect(corpoDe(api, '/api/importacoes')).toEqual({
      mes: '2026-12',
      texto: 'conteudo ficticio',
      itens: [
        { chave: 'a', incluir: true, divisao: proporcional },
        { chave: 'b', incluir: false, divisao: proporcional },
        { chave: 'c', incluir: true, divisao: proporcional },
        { chave: 'd', incluir: false, divisao: { tipo: 'soDono' } },
      ],
    })
  })

  it('começa com o pagamento da fatura desmarcado, e o estorno marcado', async () => {
    const api = simularApi({
      ...base(),
      'POST /api/importacoes/previa': previa([
        item('a'),
        item('p', { descricao: 'PAGAMENTO ON LINE', valor: -90000 }),
        item('c', { descricao: 'ESTORNO FICTICIO', valor: -2000 }),
      ]),
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    const marcados = () => [0, 1, 2].map((i) => caixa(tela, i).checked)

    expect(marcados()).toEqual([true, false, true])
    expect(linhas(tela)[1]!.get('.pagamento-da-fatura').text()).toBe('Pagamento da fatura')
    expect(linhas(tela)[1]!.find('.estorno').exists()).toBe(false)
    expect(linhas(tela)[2]!.find('.estorno').exists()).toBe(true)
    expect(texto(tela, '.total')).toContain('2 itens, R$ 80,00')
    expect(texto(tela, '.total')).toContain('Total da fatura: R$ 80,00')

    await tela.get('.selecionar-todos').setValue(true)
    expect(marcados()).toEqual([true, false, true])

    await linhas(tela)[1]!.get('.incluir').setValue(true)
    expect(texto(tela, '.total')).toContain('3 itens, -R$ 820,00')
    await tela.get('.confirmar').trigger('click')
    await flushPromises()
    expect(corpoDe(api, '/api/importacoes').itens[1]).toMatchObject({ chave: 'p', incluir: true })
  })

  it('para quem divide, "Só meu" é soOutra', async () => {
    simularApi({
      ...base(alex),
      'POST /api/importacoes/previa': previa([item('a', { divisao: { tipo: 'soOutra' } })]),
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    expect(linhas(tela)[0]!.get('fieldset').findAll('label').map((l) => l.text())).toEqual([
      'Só meu',
      '50/50',
      'De Rafa',
      'Proporcional',
    ])
    expect(marcada(tela, 0)).toBe('soOutra')
    expect(texto(tela, '.parte-outra')).toBe('R$ 100,00')
  })

  it('não confirma sem nada marcado', async () => {
    const api = simularApi({
      ...base(),
      'POST /api/importacoes/previa': previa([item('d', { jaImportado: true })]),
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    expect(tela.text()).toContain('Todos os itens deste arquivo já foram importados')
    expect(tela.get('.confirmar').attributes('disabled')).toBeDefined()
    expect(gravou(api)).toBe(false)
  })

  it('mostra o mês sem itens', async () => {
    simularApi({ ...base(), 'POST /api/importacoes/previa': previa([]) })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    expect(tela.text()).toContain('Nenhum item para importar')
  })

  it('mostra o resultado e abre os lançamentos do mês importado', async () => {
    simularApi({
      ...base(),
      'POST /api/importacoes': () => json({ mes: '2027-01', importados: 1, jaImportados: 2 }, 201),
    })
    const { tela, router } = await abrir('/importar-fatura')
    await revisar(tela)
    await tela.get('.confirmar').trigger('click')
    await flushPromises()

    expect(texto(tela, '.resultado')).toContain('1 item importado')
    expect(texto(tela, '.resultado')).toContain('2 itens já tinham sido importados')
    expect(tela.text()).not.toContain('Loja a')
    await tela.get('.ver-lancamentos').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/lancamentos')
    expect(tela.text()).toContain('Janeiro 2027')
  })

  it.each([
    [new File([''], 'vazio.csv'), 'O arquivo está vazio'],
    [new File(['x'.repeat(500_001)], 'longo.csv'), 'grande demais'],
    [new File([new Uint8Array([76, 97, 110, 231, 97])], 'latin1.csv'), 'UTF-8'],
  ])('recusa o arquivo antes de enviar (%#)', async (arquivo, mensagem) => {
    const api = simularApi(base())
    const { tela } = await abrir('/importar-fatura')
    await escolher(tela, arquivo)
    await tela.get('form').trigger('submit')
    await flushPromises()

    expect(tela.get('[role="alert"]').text()).toContain(mensagem)
    expect(api.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(false)
  })

  it.each([
    [() => json({ erro: 'Linha 2: data inválida', campos: ['texto'] }, 400), 'Linha 2: data'],
    [() => json({ erro: 'Pedido inválido' }, 413), 'grande demais'],
    [() => new Response('', { status: 500 }), 'Não foi possível conectar'],
  ])('mostra o erro da prévia (%#)', async (resposta, mensagem) => {
    simularApi({ ...base(), 'POST /api/importacoes/previa': resposta })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    expect(tela.get('[role="alert"]').text()).toContain(mensagem)
    expect(tela.find('form').exists()).toBe(true)
  })

  it('mantém a revisão se a confirmação falhar', async () => {
    simularApi({
      ...base(),
      'POST /api/importacoes': () => json({ erro: 'A revisão não confere' }, 400),
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    await tela.get('.confirmar').trigger('click')
    await flushPromises()
    expect(tela.get('footer [role="alert"]').text()).toBe('A revisão não confere')
    expect(linhas(tela)).toHaveLength(4)
  })

  it('401 descarta a fatura e vai para /entrar', async () => {
    simularApi({ ...base(), 'POST /api/importacoes': () => json({ erro: 'x' }, 401) })
    const { tela, router } = await abrir('/importar-fatura')
    await revisar(tela)
    await tela.get('.confirmar').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/entrar')
    expect(tela.text()).not.toContain('Loja a')
  })

  it('não mostra a prévia se outra conta entrou no navegador', async () => {
    let quem = usuario
    simularApi({
      ...base(),
      'GET /api/eu': () => json(quem),
      'POST /api/importacoes/previa': () => {
        quem = alex
        return previa()()
      },
    })
    const { tela } = await abrir('/importar-fatura')
    await revisar(tela)
    expect(tela.text()).toContain('Outra conta entrou')
    expect(tela.text()).not.toContain('Loja a')
  })

  it('tenta de novo se não carregar as pessoas', async () => {
    let falhar = true
    simularApi({
      ...base(),
      'GET /api/pessoas': () =>
        falhar ? new Response('', { status: 500 }) : base()['GET /api/pessoas'](),
    })
    const { tela } = await abrir('/importar-fatura')
    expect(tela.get('[role="alert"]').text()).toContain('Não foi possível conectar')
    falhar = false
    await tela.get('.tentar').trigger('click')
    await flushPromises()
    expect(tela.find('input[type="file"]').exists()).toBe(true)
  })
})
