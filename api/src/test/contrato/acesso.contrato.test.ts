// O que vale para todos os endereços: login, sessão, origem, corpo e cabeçalhos.
import { SignJWT } from 'jose'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  cookieDe,
  criarPrisma,
  entrar,
  entrarTodos,
  erro,
  limparDados,
  novoApp,
  ORIGEM,
  pedir,
  prepararBancoDeTeste,
  recriarCasa,
  respostaJson,
  retrato,
  SEGREDO,
  type App,
  type Banco,
  type Metodo,
  type Quem,
} from '../apoio/contrato'

let banco: Banco
let app: App
let cookies: Record<Quem, string>

beforeAll(async () => {
  banco = prepararBancoDeTeste()
  await recriarCasa(banco)
  await limparDados(banco)
  app = novoApp(banco)
  cookies = await entrarTodos(app)
}, 60_000)

afterAll(async () => {
  await banco?.$disconnect()
})

const PROTEGIDOS: [Metodo, string][] = [
  ['get', '/api/eu'],
  ['post', '/api/senha'],
  ['get', '/api/pessoas'],
  ['get', '/api/opcoes'],
  ['get', '/api/lancamentos?mes=2026-12'],
  ['post', '/api/lancamentos'],
  ['post', '/api/lancamentos/excluir'],
  ['put', '/api/lancamentos/1'],
  ['delete', '/api/lancamentos/1'],
  ['get', '/api/contas-fixas'],
  ['post', '/api/contas-fixas'],
  ['put', '/api/contas-fixas/1'],
  ['put', '/api/contas-fixas/1/ativa'],
  ['get', '/api/rendas?mes=2026-12'],
  ['put', '/api/rendas/2026-12'],
  ['delete', '/api/rendas/2026-12'],
  ['get', '/api/reservas?mes=2026-12'],
  ['post', '/api/reservas'],
  ['put', '/api/reservas/1'],
  ['delete', '/api/reservas/1'],
  ['get', '/api/percentual?mes=2026-12'],
  ['put', '/api/percentual/2026-12'],
  ['get', '/api/resumo?mes=2026-12'],
  ['post', '/api/acerto/pagamentos'],
  ['delete', '/api/acerto/pagamentos/1'],
  ['post', '/api/importacoes/previa'],
  ['post', '/api/importacoes'],
]

const SEM_LOGIN = erro(401, 'Faça login para continuar')

const assinar = (sub: string, jti: string, expira: number, segredo = SEGREDO) =>
  new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setJti(jti)
    .setExpirationTime(expira)
    .sign(new TextEncoder().encode(segredo))

const idDaSessao = (cookie: string) =>
  JSON.parse(Buffer.from(cookie.split('.')[1]!, 'base64url').toString()) as {
    sub: string
    jti: string
    exp: number
  }

/** Cookies que não dão acesso: sessão vencida no banco, encerrada e tokens ruins. */
async function cookiesRecusados() {
  const vencida = cookieDe(await entrar(app, 'outra'))
  const encerrada = cookieDe(await entrar(app, 'outra'))
  await banco.sessao.delete({ where: { id: idDaSessao(encerrada).jti } })
  // Por último: um login depois disto apagaria a linha vencida
  await banco.sessao.update({
    where: { id: idDaSessao(vencida).jti },
    data: { expiraEm: new Date(Date.now() - 1000) },
  })
  // A linha continua no banco: o que recusa o acesso é a data
  expect(await banco.sessao.count({ where: { id: idDaSessao(vencida).jti } })).toBe(1)

  const { sub, jti, exp } = idDaSessao(cookies.dono)
  const daOutra = idDaSessao(cookies.outra)
  return {
    vencida,
    encerrada,
    'token vencido': `sessao=${await assinar(sub, jti, Math.floor(Date.now() / 1000) - 10)}`,
    'outra chave': `sessao=${await assinar(sub, jti, exp, 'x'.repeat(32))}`,
    'sessão de outra pessoa': `sessao=${await assinar(sub, daOutra.jti, exp)}`,
    'usuário inválido': `sessao=${await assinar('abc', jti, exp)}`,
    'sem jti': `sessao=${await assinar(sub, '', exp)}`,
    lixo: 'sessao=nao-e-um-token',
    'sem cookie': '',
  }
}

describe('login exigido', () => {
  let recusados: Awaited<ReturnType<typeof cookiesRecusados>>
  beforeAll(async () => {
    recusados = await cookiesRecusados()
  })

  it.each(PROTEGIDOS)('%s %s', async (metodo, caminho) => {
    for (const [caso, cookie] of Object.entries(recusados)) {
      const corpo = metodo === 'get' || metodo === 'delete' ? undefined : {}
      const resposta = retrato(await pedir(app, metodo, caminho, cookie, corpo))
      expect(resposta, caso).toStrictEqual(SEM_LOGIN)
    }
  })
})

describe('origem (CSRF)', () => {
  const ALTERAM: [Metodo, string][] = [
    ['post', '/api/login'],
    ['post', '/api/logout'],
    ...PROTEGIDOS.filter(([metodo]) => metodo !== 'get'),
  ]

  it.each(ALTERAM)('%s %s', async (metodo, caminho) => {
    const recusada = erro(403, 'Origem não permitida')
    const sem = request(app)[metodo](caminho).set('Cookie', cookies.dono)
    expect(retrato(await sem)).toStrictEqual(recusada)
    const errada = request(app)[metodo](caminho)
    errada
      .set('Cookie', cookies.dono)
      .set('Origin', 'http://invasor.example.com')
    expect(retrato(await errada)).toStrictEqual(recusada)
    // Sem login, a origem é conferida antes
    expect(retrato(await request(app)[metodo](caminho))).toStrictEqual(recusada)
  })

  it('não é exigida em consultas', async () => {
    const resposta = await request(app)
      .get('/api/opcoes')
      .set('Cookie', cookies.dono)
      .set('Origin', 'http://invasor.example.com')
    expect(resposta.status).toBe(200)
    // Nenhum cabeçalho de CORS libera a leitura por outro site
    expect(resposta.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('corpo do pedido', () => {
  const cru = (caminho: string, corpo: string) =>
    request(app)
      .post(caminho)
      .set('Cookie', cookies.dono)
      .set('Origin', ORIGEM)
      .set('Content-Type', 'application/json')
      .send(corpo)

  it.each(['/api/login', '/api/lancamentos', '/api/importacoes', '/api/importacoes/previa'])(
    'JSON quebrado: %s',
    async (caminho) => {
      expect(retrato(await cru(caminho, '{'))).toStrictEqual(erro(400, 'Pedido inválido'))
    },
  )

  it('limite de 100 kB no geral e de 1 MB na importação', async () => {
    const grande = (kb: number) => JSON.stringify({ texto: 'a'.repeat(kb * 1024) })
    const recusado = erro(413, 'Pedido inválido')
    expect(retrato(await cru('/api/lancamentos', grande(101)))).toStrictEqual(recusado)
    expect(retrato(await cru('/api/importacoes', grande(1025)))).toStrictEqual(recusado)
    expect(retrato(await cru('/api/importacoes/previa', grande(1025)))).toStrictEqual(recusado)
    expect((await cru('/api/importacoes/previa', grande(200))).status).toBe(400)
  })

  it('na importação, o login é conferido antes de ler o corpo', async () => {
    const resposta = await request(app)
      .post('/api/importacoes')
      .set('Origin', ORIGEM)
      .set('Content-Type', 'application/json')
      .send('{')
    expect(retrato(resposta)).toStrictEqual(SEM_LOGIN)
  })

  it('sem corpo JSON, os campos são apontados como inválidos', async () => {
    const resposta = await pedir(app, 'post', '/api/lancamentos', cookies.dono)
    expect(retrato(resposta)).toStrictEqual(erro(400, 'Confira os dados do lançamento', ['']))
  })
})

describe('cabeçalhos e endereços', () => {
  it('saúde', async () => {
    const resposta = await request(app).get('/api/health')
    expect(retrato(resposta)).toStrictEqual(respostaJson(200, { status: 'ok' }))
    expect(resposta.headers['x-powered-by']).toBeUndefined()
    expect(resposta.headers['content-security-policy']).toBeUndefined()
    expect(resposta.headers['strict-transport-security']).toBeUndefined()
  })

  it('em produção, cabeçalhos de segurança no sucesso e no erro', async () => {
    const producao = novoApp(banco, { producao: true })
    for (const caminho of ['/api/health', '/api/eu']) {
      const resposta = await request(producao).get(caminho)
      const { headers } = resposta
      expect(retrato(resposta).outros).toStrictEqual([
        'content-security-policy',
        'cross-origin-opener-policy',
        'cross-origin-resource-policy',
        'etag',
        'permissions-policy',
        'referrer-policy',
        'strict-transport-security',
        'x-content-type-options',
        'x-frame-options',
      ])
      expect(headers).toMatchObject({
        'content-security-policy':
          "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
          "font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; " +
          "form-action 'self'; frame-ancestors 'none'",
        'strict-transport-security': 'max-age=31536000',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'same-origin',
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-resource-policy': 'same-origin',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
        'cache-control': 'no-store',
      })
      expect(headers['x-powered-by']).toBeUndefined()
    }
  })

  // Comportamento de hoje: endereço desconhecido responde a página de erro do Express
  it('endereço que não existe', async () => {
    const resposta = retrato(await pedir(app, 'get', '/api/nada', cookies.dono))
    expect(resposta).toMatchObject({
      status: 404,
      tipo: 'text/html; charset=utf-8',
      cache: 'no-store',
    })
    expect(resposta.outros).toStrictEqual(['content-security-policy', 'x-content-type-options'])
    expect(resposta.corpo).toContain('<pre>Cannot GET /api/nada</pre>')
    expect((await request(app).get('/api/nada')).status).toBe(404)
  })

  it('falha do banco vira erro 500 sem detalhes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const quebrado = novoApp(criarPrisma('mysql://ninguem:x@127.0.0.1:1/nenhum'))
    const resposta = await pedir(quebrado, 'get', '/api/pessoas', cookies.dono)
    expect(retrato(resposta)).toStrictEqual(erro(500, 'Erro interno'))
    expect(log).toHaveBeenCalledTimes(1)
    log.mockRestore()
  }, 30_000)
})
