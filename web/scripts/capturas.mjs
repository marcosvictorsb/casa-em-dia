// Capturas das telas para comparar com design/. Uso: npm run capturas -w web
// Sobe um Vite próprio e responde toda a /api com dados FICTÍCIOS: não toca no banco.
// Fotografa em telefone, tablet e computador, e falha se a página rolar para o lado, se algo
// ficar atrás do menu inferior, se um alvo de toque for pequeno ou se a última coluna de uma
// tabela (Ações, Divisão) ficar fora da área visível. As de 1280 ficam em capturas/, as outras
// em capturas/<largura>/.
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const PORTA = Number(process.env.PORTA_CAPTURAS ?? 5199)
const raiz = fileURLToPath(new URL('..', import.meta.url))
const saida = fileURLToPath(new URL('../capturas/', import.meta.url))

const TAMANHOS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  // O menor computador: menu lateral e tabelas juntos
  { width: 1024, height: 768 },
  { width: 1280, height: 1024 },
]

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
  // Como a API: só o gasto próprio que ainda não vem de conta fixa
  podeVirarContaFixa: !extra.contaFixa && extra.podeEditar !== false && !extra.previsto,
  ...extra,
})
const daOutra = { pagoPor: 'outra', podeEditar: false }
// Sem espaço, como algumas vêm da fatura: não podem alargar a tabela
const SEM_ESPACO = 'MERCADOLIVRE*FICTICIOCOMPRAONLINE1234567'
// Em ordem de data, como a API devolve
const lancamentos = [
  gasto('08', SEM_ESPACO, 'Supermercado', 'descontoEmFolha', 123456, 'proporcional'),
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

// Exemplo do docs/PLANEJAMENTO.md (acerto de R$ 285,00), mais gastos pessoais fictícios de cada um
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

  /** Tela Acompanhamento, com valores fictícios: mês vazio, sem salário, falta e estorno. */
  function acompanhamento(eu, { vazio = false } = {}) {
    const meses = ['07', '08', '09', '10', '11', '12'].map((numero, i) => {
      const semDados = vazio || i === 0
      return {
        mes: `2026-${numero}`,
        previsao: false,
        vazio: semDados,
        minhaParte: semDados ? 0 : [0, 128000, 412345, 136500, 150990, 136500][i],
        sobra: semDados || i === 1 ? null : [0, null, -62345, 233500, 180000, 233500][i],
        salarioDeMes: null,
      }
    })
    const proximos = ['01', '02', '03', '04', '05', '06']
    return {
      ...respostasDoExemplo(eu),
      '/api/acompanhamento': {
        mes: '2026-12',
        eu,
        meses,
        origem: vazio
          ? { contasFixas: 0, cartao: 0, outros: 0 }
          : { contasFixas: 136500, cartao: -3000, outros: 2123456 },
        parcelas: proximos.map((numero, i) => ({
          mes: `2027-${numero}`,
          total: vazio ? 0 : [123456, 123456, 45000, 20000, 20000, 0][i],
        })),
        categorias: vazio
          ? []
          : [
              { categoria: 'Supermercado', atual: 2123456, anterior: 98000 },
              { categoria: 'Moradia', atual: 80500, anterior: 80500 },
              { categoria: 'Restaurantes', atual: 0, anterior: 12000 },
              { categoria: 'Compras', atual: -3000, anterior: 45000 },
            ],
      },
    }
  }

  for (const tamanho of TAMANHOS) {
    const telefone = tamanho.width < 768
    const pasta = tamanho.width === 1280 ? saida : `${saida}${tamanho.width}/`
    await mkdir(pasta, { recursive: true })
    console.log(`Capturando ${tamanho.width} x ${tamanho.height} em ${pasta}`)

      async function abrir(caminho, { logado = true, extras = {} } = {}) {
        const pagina = await navegador.newPage({
          viewport: tamanho,
          locale: 'pt-BR',
          isMobile: telefone,
          hasTouch: tamanho.width < 1024,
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

      /** Mede a tela como está. No computador só confere a rolagem lateral e as colunas. */
      async function conferir(pagina, nome) {
        const achados = await pagina.evaluate((largura) => {
          const achados = []
          const nomear = (e) =>
            `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 40)}"`
          const raiz = document.documentElement
          if (raiz.scrollWidth > largura) achados.push(`página rola para o lado (${raiz.scrollWidth}px)`)
          // O fim de cada linha da tabela não pode ficar cortado pela tela nem por quem a envolve
          for (const celula of document.querySelectorAll('main tr > :last-child')) {
            if (!celula.checkVisibility()) continue
            // Nos cartões, o cabeçalho só existe para o leitor de tela
            const cabecalho = celula.closest('thead')
            if (cabecalho && getComputedStyle(cabecalho).position === 'absolute') continue
            const caixa = celula.getBoundingClientRect()
            let limite = largura
            for (let pai = celula.parentElement; pai; pai = pai.parentElement) {
              if (getComputedStyle(pai).overflowX === 'visible') continue
              limite = Math.min(limite, pai.getBoundingClientRect().right)
            }
            if (caixa.width && caixa.right > limite + 1) {
              achados.push(`coluna fora da área visível: ${nomear(celula)} (+${Math.round(caixa.right - limite)}px)`)
              break
            }
          }
          for (const e of document.querySelectorAll('main td label, main td button')) {
            // Rótulo de caixa pequena não tem texto para cortar
            if (e.checkVisibility() && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1) {
              achados.push(`texto cortado: ${nomear(e)} (${e.scrollWidth} em ${e.clientWidth}px)`)
              break
            }
          }
          if (largura >= 1024) return achados

          for (const e of document.querySelectorAll('body *')) {
            if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) {
              achados.push(`área rola para o lado: ${nomear(e)} (${e.scrollWidth} em ${e.clientWidth}px)`)
            }
          }
          const alvos =
            'button, a[href], summary, select, input:not(.sr-only), label:has(input[type=checkbox])'
          for (const e of document.querySelectorAll(alvos)) {
            const caixa = e.getBoundingClientRect()
            const estilo = getComputedStyle(e)
            if (!caixa.width || estilo.visibility === 'hidden') continue
            // Link no meio de um texto e caixa dentro de um rótulo maior não contam
            if (e.tagName === 'A' && estilo.display === 'inline') continue
            if (e.matches('input') && e.closest('label')?.getBoundingClientRect().height >= 43.5) continue
            if (caixa.width < 43.5 || caixa.height < 43.5) {
              achados.push(`alvo pequeno: ${nomear(e)} ${Math.round(caixa.width)}x${Math.round(caixa.height)}`)
            }
          }
          return achados
        }, tamanho.width)
        for (const achado of achados) problemas.push(`${tamanho.width} ${nome}: ${achado}`)
      }

      /** Rolando até o fim, nada da tela pode sobrar atrás do menu, do botão flutuante ou das barras. */
      async function conferirOFim(pagina, nome) {
        await pagina.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const cobertos = await pagina.evaluate(() => {
          if (document.querySelector('dialog[open]')) return []
          const fixos = 'aside, .menu-inferior, .novo-gasto, .barra-de-selecao, footer'
          return [...document.querySelectorAll('main button, main a, main input, main summary, main p, main td')]
            .filter((e) => !e.closest(fixos) && !e.matches('.sr-only') && !e.closest('thead'))
        // O conteúdo de um bloco fechado não está na tela
        .filter((e) => e.checkVisibility())
            .filter((e) => {
              const caixa = e.getBoundingClientRect()
              if (!caixa.width || !caixa.height) return false
              const x = caixa.left + caixa.width / 2
              const y = caixa.top + caixa.height / 2
              if (y < 0) return false
              const emCima = document.elementFromPoint(x, y)
              // Presa no topo, a barra de seleção só cobre o que já passou: basta rolar de volta
              const barra = emCima?.closest('.barra-de-selecao')
              if (barra && barra.getBoundingClientRect().top <= 1) return false
              return !emCima || Boolean(emCima.closest(fixos))
            })
            .map((e) => `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 40)}"`)
        })
        for (const item of cobertos) problemas.push(`${tamanho.width} ${nome}: coberto no fim: ${item}`)
        await pagina.screenshot({ path: `${pasta}${nome}-fim.png` })
      }

      const salvar = async (pagina, nome, opcoesDaCaptura = { fullPage: true }) => {
        await conferir(pagina, nome)
        await pagina.screenshot({ path: `${pasta}${nome}.png`, ...opcoesDaCaptura })
        // Em tela pequena, o menu é fixo: a foto da página inteira não mostra o que ele cobre
        if (tamanho.width < 1024 && opcoesDaCaptura.fullPage) {
          await conferirOFim(pagina, nome)
          await pagina.evaluate(() => window.scrollTo(0, 0))
        }
      }

      const entrar = await abrir('/entrar', { logado: false })
      await entrar.fill('#email', 'rafa@exemplo.com.br')
      await entrar.fill('#senha', 'senhaficti')
      await entrar.locator('#senha').blur()
      await salvar(entrar, 'entrar')

      const lista = await abrir('/lancamentos')
      await salvar(lista, 'lancamentos')
      if (tamanho.width < 1024) {
        await lista.click('.mais')
        await salvar(lista, 'menu-mais', {})
        await lista.keyboard.press('Escape')
      }
      if (telefone) {
        await lista.click('.abrir-filtros')
        await salvar(lista, 'lancamentos-filtros-abertos', {})
        await lista.click('.abrir-filtros')
        await lista.click('.modo-selecao')
      }
      await lista.locator('.selecionar').first().check()
      await salvar(lista, 'selecao-em-lote')
      await lista.click('.excluir-selecionados')
      await salvar(lista, 'excluir-em-lote', {})
      await lista.keyboard.press('Escape')
      if (telefone) await lista.click('.modo-selecao')
      else await lista.locator('.selecionar').first().uncheck()
      await lista.getByRole('button', { name: 'Tornar conta fixa: Supermercado do bairro' }).click()
      await salvar(lista, 'tornar-conta-fixa', {})
      await lista.keyboard.press('Escape')
      await lista.getByRole('button', { name: 'Editar Supermercado do bairro' }).click()
      await salvar(lista, 'editar-gasto', {})
      await lista.click('input[value="personalizado"] >> xpath=..')
      await lista.click('dialog [type="submit"]')
      await salvar(lista, 'editar-gasto-com-erro', {})
      await lista.keyboard.press('Escape')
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
      if (telefone) await lista.click('.abrir-filtros')
      await lista.getByRole('button', { name: 'Divididos' }).click()
      await salvar(lista, 'lancamentos-filtrados')

      const fixas = await abrir('/contas-fixas')
      await salvar(fixas, 'contas-fixas')
      await fixas.click('.nova-conta')
      await salvar(fixas, 'nova-conta-fixa', {})
      await fixas.keyboard.press('Escape')
      await fixas.getByRole('button', { name: 'Editar Aluguel' }).click()
      await salvar(fixas, 'editar-conta-fixa', {})
      await fixas.keyboard.press('Escape')
      await fixas.getByRole('button', { name: 'Desativar Aluguel' }).click()
      await salvar(fixas, 'desativar-conta-fixa', {})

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
          await pagina.click('.pagar-tudo')
          await salvar(pagina, 'pagamento-total', {})
          await pagina.keyboard.press('Escape')
          for (const resumo of await pagina.locator('summary').all()) await resumo.click()
          await salvar(pagina, 'acerto-blocos')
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

      for (const [nome, extras] of [
        ['acompanhamento', acompanhamento('dono')],
        ['acompanhamento-alex', acompanhamento('outra')],
        ['acompanhamento-vazio', acompanhamento('dono', { vazio: true })],
      ]) {
        const pagina = await abrir('/acompanhamento', { extras })
        await pagina.waitForSelector('.seis-meses')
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
        `"17/12/2026","${SEM_ESPACO}","SUPERMERCADO","Parcela 2/12","R$ 1.234,56"`,
      ].join('\n')
      const importacao = {
        '/api/importacoes/previa': {
          mes: '2026-12',
          percentualDono: 7000,
          ignorados: 0,
          contasDoMes: [
            { id: 1, descricao: 'YouTube Premium', valor: 4190 },
            { id: 2, descricao: 'Internet', valor: 10000 },
          ],
          itens: dominio.lerFaturaInter(csv).map((item, i) => ({
            ...item,
            divisao: { tipo: i === 0 ? 'proporcional' : 'soDono' },
            jaImportado: item.descricao === 'FARMACIA FICTICIA',
            contaFixaSugerida: item.descricao === 'YOUTUBE PREMIUM' ? 1 : null,
          })),
        },
        '/api/importacoes': { mes: '2026-12', importados: 4, jaImportados: 1, vinculados: 1 },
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
      await fatura.getByLabel('Selecionar SUPERMERCADO FICTICIO').check()
      await salvar(fatura, 'importar-fatura-revisao', {})
      await salvar(fatura, 'importar-fatura-revisao-inteira')
      await fatura.click('.confirmar')
      await fatura.waitForSelector('.resultado')
      await salvar(fatura, 'importar-fatura-resultado')

      // Uma fatura grande, para a revisão com o rodapé fixo
      const grande = [
        'Data,Lançamento,Categoria,Tipo,Valor',
        ...Array.from(
          { length: 40 },
          (_, i) =>
            `"${String((i % 27) + 1).padStart(2, '0')}/12/2026","${i === 1 ? SEM_ESPACO : `ESTABELECIMENTO FICTICIO DE NOME COMPRIDO ${i + 1}`}","SUPERMERCADO","${i % 5 ? 'Compra à vista' : 'Parcela 2/12'}","R$ 1.234,56"`,
        ),
      ].join('\n')
      const muitos = await abrir('/importar-fatura', {
        extras: {
          '/api/importacoes/previa': {
            ...importacao['/api/importacoes/previa'],
            itens: dominio
              .lerFaturaInter(grande)
              .map((item) => ({
                ...item,
                divisao: { tipo: 'soDono' },
                jaImportado: false,
                contaFixaSugerida: null,
              })),
          },
        },
      })
      await muitos.setInputFiles('input[type="file"]', {
        name: 'fatura-grande.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(grande),
      })
      await muitos.getByRole('button', { name: 'Continuar para revisão' }).click()
      await muitos.waitForSelector('tbody tr')
      await salvar(muitos, 'importar-fatura-40-itens', {})
      if (tamanho.width < 1024) await conferirOFim(muitos, 'importar-fatura-40-itens')
    for (const contexto of navegador.contexts()) await contexto.close()
  }

  if (problemas.length) {
    console.error(problemas.join('\n'))
    process.exitCode = 1
  }
} finally {
  await navegador?.close()
  await servidor.close()
}
