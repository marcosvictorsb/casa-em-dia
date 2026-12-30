// Capturas das telas para comparar com design/. Uso: npm run capturas -w web
// Sobe um Vite próprio e responde toda a /api com dados FICTÍCIOS: não toca no banco.
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORTA = Number(process.env.PORTA_CAPTURAS ?? 5199)
const raiz = fileURLToPath(new URL('..', import.meta.url))
const saida = fileURLToPath(new URL('../capturas/', import.meta.url))

// Se algo escapar da interceptação, o proxy aponta para uma porta sem API
process.env.API_PORT = '9'

const pessoas = [
  { nome: 'Rafa', pessoa: 'dono' },
  { nome: 'Alex', pessoa: 'outra' },
]
const opcoes = {
  categorias: [
    'Moradia',
    'Contas',
    'Supermercado',
    'Restaurantes',
    'Transporte',
    'Saúde',
    'Compras',
    'Serviços',
    'Outros',
  ],
  formasPagamento: ['cartao', 'pix', 'debito', 'dinheiro', 'descontoEmFolha'],
}

let id = 0
const gasto = (dia, descricao, categoria, formaPagamento, valor, tipo, extra = {}) => ({
  id: ++id,
  data: `2026-12-${dia}`,
  mes: '2026-12',
  descricao,
  categoria,
  formaPagamento,
  valor,
  pagoPor: 'dono',
  divisao: { tipo },
  contaFixa: false,
  previsto: false,
  podeEditar: true,
  ...extra,
})
const daOutra = { pagoPor: 'outra', podeEditar: false }
// Em ordem de data, como a API devolve
const lancamentos = [
  gasto('10', 'Academia e natação', 'Serviços', 'cartao', 51990, 'soDono'),
  gasto('18', 'Feira orgânica da semana', 'Supermercado', 'pix', 19620, 'proporcional', daOutra),
  gasto('19', 'Estacionamento do trabalho', 'Transporte', 'cartao', 21000, 'soOutra'),
  gasto('21', 'Farmácia', 'Saúde', 'debito', 14200, 'meio'),
  gasto('22', 'Tênis de corrida', 'Compras', 'cartao', 49000, 'soDono'),
  gasto('24', 'Conta de luz', 'Contas', 'pix', 24830, 'proporcional', daOutra),
  gasto('25', 'Aspirador robô', 'Compras', 'cartao', 32000, 'proporcional', { contaFixa: true }),
  gasto('27', 'Supermercado do bairro', 'Supermercado', 'cartao', 68490, 'proporcional'),
]

const conta = (dia, descricao, categoria, formaPagamento, valor, pagoPor = 'dono') => ({
  id: ++id,
  descricao,
  categoria,
  formaPagamento,
  valor,
  pagoPor,
  divisao: { tipo: 'proporcional' },
  diaVencimento: dia,
  mesInicio: '2026-10',
  ativa: true,
  podeEditar: pagoPor === 'dono',
  minhaParte: (valor * 7) / 10,
})
const contas = [
  conta(5, 'Aluguel', 'Moradia', 'pix', 100000),
  conta(10, 'Internet', 'Contas', 'debito', 10000),
  conta(10, 'Condomínio', 'Moradia', 'pix', 15000),
  conta(15, 'Plano de saúde', 'Saúde', 'descontoEmFolha', 50000, 'outra'),
  conta(28, 'Luz', 'Contas', 'pix', 20000, 'outra'),
]

const respostas = {
  '/api/eu': { nome: 'Rafa', email: 'rafa@exemplo.com.br', pessoa: 'dono' },
  '/api/pessoas': pessoas,
  '/api/opcoes': opcoes,
  '/api/lancamentos': { mes: '2026-12', percentualDono: 7000, previsao: false, lancamentos },
  '/api/contas-fixas': {
    mes: '2026-12',
    percentualDono: 7000,
    totais: { valor: 195000, minhaParte: 136500 },
    contas,
  },
}

// Exemplo do PLANEJAMENTO.md (acerto de R$ 285,00), mais gastos pessoais fictícios de cada um
const fixa = { contaFixa: true }
const gastosDoExemplo = [
  gasto('05', 'Aluguel', 'Moradia', 'pix', 100000, 'proporcional', fixa),
  gasto('10', 'Condomínio', 'Moradia', 'pix', 15000, 'proporcional', fixa),
  gasto('10', 'Internet', 'Contas', 'debito', 10000, 'proporcional', fixa),
  gasto('15', 'Plano de saúde', 'Saúde', 'descontoEmFolha', 50000, 'proporcional', {
    ...daOutra,
    ...fixa,
  }),
  gasto('18', 'Supermercado do bairro', 'Supermercado', 'cartao', 20000, 'soOutra'),
  gasto('20', 'Luz', 'Contas', 'pix', 20000, 'proporcional', fixa),
  gasto('22', 'Tênis de corrida', 'Compras', 'cartao', 80000, 'soDono'),
  gasto('26', 'Cinema', 'Restaurantes', 'cartao', 6000, 'soOutra', daOutra),
]

// Cache separado, para não mexer no de um "npm run dev" que esteja rodando
const servidor = await createServer({
  root: raiz,
  configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
  cacheDir: 'node_modules/.vite-capturas',
  server: { port: PORTA, strictPort: true },
  logLevel: 'warn',
})

let navegador
try {
  await servidor.listen()
  const origem = `http://localhost:${PORTA}`
  await mkdir(saida, { recursive: true })
  navegador = await chromium.launch()
  const problemas = []
  const dominio = await servidor.ssrLoadModule('@financeiro/dominio')

  /** O que a API responderia para quem entrou, calculado com as regras do app. */
  function respostasDoExemplo(eu, { pago = 0, salario = eu === 'dono' ? 400000 : 250000 } = {}) {
    const visiveis = gastosDoExemplo.filter(
      (item) => item.pagoPor === eu || item.divisao.tipo !== (eu === 'dono' ? 'soOutra' : 'soDono'),
    )
    // Como na API: o cinema é só de Alex
    const lancamentos = visiveis.filter(
      (item) => eu === 'outra' || !(item.pagoPor === 'outra' && item.divisao.tipo === 'soOutra'),
    )
    const dosDois = gastosDoExemplo.filter((item) => {
      const partes = dominio.dividir(item.valor, item.divisao, 7000)
      return partes[item.pagoPor === 'dono' ? 'outra' : 'dono'] !== 0
    })
    const acerto = dominio.calcularAcerto(dosDois, 7000)
    const pagamentos = pago
      ? [{ id: 1, de: 'outra', valor: pago, data: '2026-12-20', podeDesfazer: eu === 'dono' }]
      : []
    const saldo = dominio.saldoDoAcerto(acerto, pagamentos)
    const reservas = [{ id: 1, mes: '2026-12', descricao: 'Viagem', valorCentavos: 30000 }]
    const pessoa = pessoas.find((item) => item.pessoa === eu)
    const email = `${pessoa.nome.toLowerCase()}@exemplo.com.br`
    const renda = salario === null ? [] : [{ id: 1, mes: '2026-12', valorCentavos: salario }]
    return {
      '/api/eu': { nome: pessoa.nome, email, pessoa: eu },
      '/api/lancamentos': { mes: '2026-12', percentualDono: 7000, previsao: false, lancamentos },
      '/api/resumo': {
        previsao: false,
        mes: '2026-12',
        eu,
        percentualDono: 7000,
        minhaParte: dominio.totalDasPartes(lancamentos, 7000)[eu],
        salario,
        reservas,
        totalReservas: 30000,
        sobra:
          salario === null
            ? null
            : dominio.calcularSobra({
                pessoa: eu,
                salario,
                gastos: lancamentos,
                percentualDono: 7000,
                reservas: [30000],
              }),
        acerto,
        pagamentos,
        saldo,
        podeMarcarComoPago: saldo.para === eu,
      },
      '/api/percentual': { mes: '2026-12', percentualDono: 7000, podeEditar: eu === 'dono' },
      '/api/rendas': renda,
      '/api/reservas': reservas,
    }
  }

  async function abrir(caminho, { logado = true, extras = {} } = {}) {
    const pagina = await navegador.newPage({
      viewport: { width: 1280, height: 1024 },
      locale: 'pt-BR',
    })
    await pagina.clock.setFixedTime(new Date(2026, 11, 27, 12))
    pagina.on('pageerror', (erro) => problemas.push(erro.message))
    await pagina.route('**/*', (rota) => {
      const url = new URL(rota.request().url())
      if (url.origin !== origem) {
        problemas.push(`Recurso externo bloqueado: ${url.href}`)
        return rota.abort()
      }
      if (!url.pathname.startsWith('/api/')) return rota.continue()
      // Gravações simuladas: a troca de senha e a importação da fatura
      if (url.pathname === '/api/senha') return rota.fulfill({ status: 204 })
      if (url.pathname.startsWith('/api/importacoes')) {
        return rota.fulfill({ json: extras[url.pathname] })
      }
      const corpo = extras[url.pathname] ?? respostas[url.pathname]
      if (!corpo || rota.request().method() !== 'GET' || (!logado && url.pathname === '/api/eu')) {
        return rota.fulfill({ status: 401, json: { erro: 'Faça login para continuar' } })
      }
      return rota.fulfill({ json: corpo })
    })
    await pagina.goto(origem + caminho, { waitUntil: 'networkidle' })
    await pagina.evaluate('document.fonts.ready')
    return pagina
  }

  // Janeiro visto em dezembro: só as contas fixas do exemplo, todas previstas
  function respostasDaPrevisao(eu) {
    const doMes = respostasDoExemplo(eu, { salario: null })
    const prever = (item) => ({
      ...item,
      id: `previsto-${item.id}`,
      data: item.data.replace('2026-12', '2027-01'),
      mes: '2027-01',
      previsto: true,
      podeEditar: false,
    })
    const lancamentos = doMes['/api/lancamentos'].lancamentos.filter((i) => i.contaFixa).map(prever)
    const acerto = dominio.calcularAcerto(lancamentos, 7000)
    const saldo = dominio.saldoDoAcerto(acerto, [])
    return {
      ...doMes,
      '/api/lancamentos': { mes: '2027-01', percentualDono: 7000, previsao: true, lancamentos },
      '/api/resumo': {
        ...doMes['/api/resumo'],
        mes: '2027-01',
        previsao: true,
        minhaParte: dominio.totalDasPartes(lancamentos, 7000)[eu],
        reservas: [],
        totalReservas: 0,
        acerto,
        saldo,
        podeMarcarComoPago: false,
      },
    }
  }

  const salvar = async (pagina, nome, opcoesDaCaptura = { fullPage: true }) => {
    await pagina.screenshot({ path: `${saida}${nome}.png`, ...opcoesDaCaptura })
    console.log(`${saida}${nome}.png`)
  }

  const entrar = await abrir('/entrar', { logado: false })
  await entrar.fill('#email', 'rafa@exemplo.com.br')
  await entrar.fill('#senha', 'senhaficti')
  await entrar.locator('#senha').blur()
  await salvar(entrar, 'entrar')

  const lista = await abrir('/lancamentos')
  await salvar(lista, 'lancamentos')
  await lista.click('.novo-gasto')
  await lista.fill('#valor', '100,00')
  await lista.fill('#descricao', 'Compras da semana')
  await lista.selectOption('#categoria', 'Supermercado')
  await lista.locator('#categoria').blur()
  await salvar(lista, 'novo-gasto', {})
  await lista.emulateMedia({ forcedColors: 'active' })
  await salvar(lista, 'novo-gasto-alto-contraste', {})
  await lista.emulateMedia({ forcedColors: 'none' })
  await lista.keyboard.press('Escape')
  await lista.getByRole('button', { name: 'Divididos' }).click()
  await salvar(lista, 'lancamentos-filtrados')

  const fixas = await abrir('/contas-fixas')
  await salvar(fixas, 'contas-fixas')
  await fixas.click('.nova-conta')
  await salvar(fixas, 'nova-conta-fixa', {})

  const rafa = respostasDoExemplo('dono')
  const alex = respostasDoExemplo('outra')
  const telas = [
    ['resumo', '/', rafa],
    ['resumo-alex', '/', alex],
    ['resumo-sem-salario', '/', respostasDoExemplo('dono', { salario: null })],
    ['acerto', '/acerto', rafa],
    ['acerto-alex', '/acerto', alex],
    ['acerto-parcial', '/acerto', respostasDoExemplo('dono', { pago: 10000 })],
    ['acerto-quitado', '/acerto', respostasDoExemplo('dono', { pago: 28500 })],
    ['configuracoes', '/configuracoes', rafa],
    ['configuracoes-alex', '/configuracoes', alex],
  ]
  for (const [nome, caminho, extras] of telas) {
    const pagina = await abrir(caminho, { extras })
    await salvar(pagina, nome)
    if (nome === 'configuracoes') {
      await pagina.fill('#senha-atual', 'senha-ficticia-1')
      await pagina.fill('#nova-senha', 'senha-ficticia-2')
      await pagina.fill('#confirmacao-da-senha', 'senha-ficticia-3')
      await pagina.click('.senha [type="submit"]')
      await salvar(pagina, 'senha-com-erro')
      await pagina.fill('#confirmacao-da-senha', 'senha-ficticia-2')
      await pagina.click('.senha [type="submit"]')
      await pagina.waitForSelector('.senha [role="status"]')
      await salvar(pagina, 'senha-trocada')
    }
    if (nome === 'acerto') {
      await pagina.click('.pagar-parte')
      await salvar(pagina, 'pagamento-parcial', {})
    }
    await pagina.close()
  }

  for (const [nome, caminho] of [
    ['resumo-previsao', '/'],
    ['lancamentos-previsao', '/lancamentos'],
    ['acerto-previsao', '/acerto'],
  ]) {
    const pagina = await abrir(caminho, { extras: respostasDaPrevisao('dono') })
    // O mês aberto começa no atual: a seta leva ao seguinte, já respondido como previsão
    await pagina.click('[aria-label="Próximo mês"]')
    await pagina.waitForSelector('.aviso-previsao')
    await salvar(pagina, nome)
    await pagina.close()
  }

  // Fatura fictícia, lida pelas regras do app
  const csv = [
    'Data,Lançamento,Categoria,Tipo,Valor',
    '"27/12/2026","SUPERMERCADO FICTICIO","SUPERMERCADO","Compra à vista","R$ 400,00"',
    '"25/12/2026","YOUTUBE PREMIUM","SERVICOS","Compra à vista","R$ 41,90"',
    '"25/12/2026","LOJA DE ELETRODOMESTICOS FICTICIA","COMPRAS","Parcela 4/10","R$ 200,00"',
    '"22/12/2026","ESTORNO LOJA FICTICIA","COMPRAS","Compra à vista","-R$ 30,00"',
    '"20/12/2026","PAGAMENTO ON LINE","OUTROS","Compra à vista","-R$ 900,00"',
    '"18/12/2026","FARMACIA FICTICIA","SAUDE","Compra à vista","R$ 40,00"',
  ].join('\n')
  const importacao = {
    '/api/importacoes/previa': {
      mes: '2026-12',
      percentualDono: 7000,
      ignorados: 0,
      itens: dominio.lerFaturaInter(csv).map((item, i) => ({
        ...item,
        divisao: { tipo: i === 0 ? 'proporcional' : 'soDono' },
        jaImportado: item.descricao === 'FARMACIA FICTICIA',
      })),
    },
    '/api/importacoes': { mes: '2026-12', importados: 3, jaImportados: 0 },
  }
  const fatura = await abrir('/importar-fatura', { extras: importacao })
  await fatura.setInputFiles('input[type="file"]', {
    name: 'fatura-ficticia.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
  await salvar(fatura, 'importar-fatura-envio')
  await fatura.getByRole('button', { name: 'Continuar para revisão' }).click()
  await fatura.waitForSelector('tbody tr')
  // A linha inteira do YouTube sai da importação, como o aviso pede
  await fatura.getByLabel('Importar YOUTUBE PREMIUM').uncheck()
  await fatura.getByLabel('Selecionar SUPERMERCADO FICTICIO').check()
  await salvar(fatura, 'importar-fatura-revisao', {})
  await salvar(fatura, 'importar-fatura-revisao-inteira')
  await fatura.click('.confirmar')
  await fatura.waitForSelector('.resultado')
  await salvar(fatura, 'importar-fatura-resultado')

  if (problemas.length) {
    console.error(problemas.join('\n'))
    process.exitCode = 1
  }
} finally {
  await navegador?.close()
  await servidor.close()
}
