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
  '/api/lancamentos': { mes: '2026-12', percentualDono: 7000, lancamentos },
  '/api/contas-fixas': {
    mes: '2026-12',
    percentualDono: 7000,
    totais: { valor: 195000, minhaParte: 136500 },
    contas,
  },
}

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

  async function abrir(caminho, { logado = true } = {}) {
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
      const corpo = respostas[url.pathname]
      if (!corpo || rota.request().method() !== 'GET' || (!logado && url.pathname === '/api/eu')) {
        return rota.fulfill({ status: 401, json: { erro: 'Faça login para continuar' } })
      }
      return rota.fulfill({ json: corpo })
    })
    await pagina.goto(origem + caminho, { waitUntil: 'networkidle' })
    await pagina.evaluate('document.fonts.ready')
    return pagina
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

  const lista = await abrir('/')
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

  if (problemas.length) {
    console.error(problemas.join('\n'))
    process.exitCode = 1
  }
} finally {
  await navegador?.close()
  await servidor.close()
}
