import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  bancoCom,
  comLimite,
  COOKIE_APAGADO,
  COOKIE_NOVO,
  cookieDe,
  entrar,
  erro,
  novoApp,
  ORIGEM,
  pedir,
  PESSOAS,
  prepararBancoDeTeste,
  recriarCasa,
  respostaJson,
  retrato,
  semCorpo,
  USUARIOS,
  type App,
  type Banco,
  type Quem,
} from '../apoio/contrato'

const NOVA = 'senha-ficticia-nova'
const publico = (quem: Quem) => ({
  nome: USUARIOS[quem].nome,
  email: USUARIOS[quem].email,
  pessoa: quem,
})

let banco: Banco
let app: App

beforeAll(() => {
  banco = prepararBancoDeTeste()
})

// O limite de tentativas fica em memória: um app novo por teste
beforeEach(async () => {
  await recriarCasa(banco)
  app = novoApp(banco)
})

afterAll(async () => {
  await banco?.$disconnect()
})

const login = (corpo: object, em = app) =>
  request(em).post('/api/login').set('Origin', ORIGEM).send(corpo)
const eu = (cookie: string) => pedir(app, 'get', '/api/eu', cookie)
const sessoes = () => banco.sessao.count()

/** Cabeçalhos do limite, sem a chave e o tempo restante, que variam. */
const limites = (resposta: request.Response) => ({
  politica: String(resposta.headers['ratelimit-policy']).replace(/pk=:[^:]+:/g, 'pk=:<chave>:'),
  restante: String(resposta.headers['ratelimit']).replace(/t=\d+/g, 't=<s>'),
})

const LIMITE_DE_LOGIN = {
  politica:
    '"email"; q=5; w=900; pk=:<chave>:, "ip"; q=20; w=900; pk=:<chave>:',
  restante: '"email"; r=4; t=<s>, "ip"; r=19; t=<s>',
}

describe('POST /api/login', () => {
  it.each(PESSOAS)('%s entra, com cookie e dados públicos', async (quem) => {
    const resposta = await entrar(app, quem)
    expect(retrato(resposta)).toStrictEqual(comLimite(respostaJson(200, publico(quem), [COOKIE_NOVO])))
    expect(limites(resposta)).toStrictEqual(LIMITE_DE_LOGIN)
  })

  it('em produção o cookie é Secure', async () => {
    const producao = novoApp(banco, { producao: true })
    const resposta = await entrar(producao, 'dono')
    expect(retrato(resposta).cookie).toStrictEqual([
      'sessao=<token>; Max-Age=604800; Path=/api; Expires=<data>; HttpOnly; Secure; SameSite=Strict',
    ])
    const saida = await pedir(producao, 'post', '/api/logout', cookieDe(resposta))
    expect(retrato(saida).cookie).toStrictEqual([
      'sessao=; Path=/api; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=Strict',
    ])
  })

  it('aceita o e-mail com espaços e maiúsculas e ignora campos a mais', async () => {
    const resposta = await login({
      email: '  ANA@Example.com ',
      senha: USUARIOS.dono.senha,
      id: 999,
    })
    expect(retrato(resposta)).toStrictEqual(
      comLimite(respostaJson(200, publico('dono'), [COOKIE_NOVO])),
    )
  })

  it.each([
    ['sem corpo', {}],
    ['e-mail inválido', { email: 'ana', senha: 'x' }],
    ['senha vazia', { email: USUARIOS.dono.email, senha: '' }],
    ['senha longa demais', { email: USUARIOS.dono.email, senha: 'a'.repeat(201) }],
  ])('dados inválidos: %s', async (_caso, corpo) => {
    expect(retrato(await login(corpo))).toStrictEqual(comLimite(erro(400, 'Informe e-mail e senha')))
    expect(await sessoes()).toBe(0)
  })

  it.each([
    ['senha errada', { email: USUARIOS.dono.email, senha: 'errada' }],
    ['e-mail que não existe', { email: 'ninguem@example.com', senha: 'errada' }],
    ['senha da outra pessoa', { email: USUARIOS.dono.email, senha: USUARIOS.outra.senha }],
  ])('%s', async (_caso, corpo) => {
    expect(retrato(await login(corpo))).toStrictEqual(comLimite(erro(401, 'E-mail ou senha incorretos')))
    expect(await sessoes()).toBe(0)
  })

  it('entrar de novo encerra a sessão do cookie anterior', async () => {
    const anterior = cookieDe(await entrar(app, 'dono'))
    const resposta = await request(app)
      .post('/api/login')
      .set('Origin', ORIGEM)
      .set('Cookie', anterior)
      .send({ email: USUARIOS.outra.email, senha: USUARIOS.outra.senha })
    expect(resposta.status).toBe(200)
    expect((await eu(anterior)).status).toBe(401)
    expect(await sessoes()).toBe(1)
  })

  it('limpa as sessões vencidas só da própria pessoa', async () => {
    await entrar(app, 'dono')
    await entrar(app, 'outra')
    await banco.sessao.updateMany({ data: { expiraEm: new Date(Date.now() - 1000) } })
    await entrar(app, 'dono')
    const donos = await banco.sessao.findMany({ select: { usuario: { select: { papel: true } } } })
    expect(donos.map((s) => s.usuario.papel).sort()).toEqual(['DONO', 'OUTRA'])
  })

  it('senha trocada durante a conferência: recusa e não deixa sessão', async () => {
    const emDisputa = novoApp(
      bancoCom(banco, 'sessao', () =>
        banco.usuario.update({
          where: { email: USUARIOS.dono.email },
          data: { senhaHash: 'trocada' },
        }),
      ),
    )
    const resposta = await entrar(emDisputa, 'dono')
    expect(retrato(resposta)).toStrictEqual(comLimite(erro(401, 'E-mail ou senha incorretos')))
    expect(await sessoes()).toBe(0)
  })

  it('5 falhas por e-mail: 429, até com a senha certa, sem afetar o outro e-mail', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await entrar(app, 'dono', 'errada')).status).toBe(401)
    }
    const bloqueada = await entrar(app, 'dono')
    expect(retrato(bloqueada)).toStrictEqual(
      comLimite(erro(429, 'Muitas tentativas. Aguarde alguns minutos.'), 'retry-after'),
    )
    expect(Number(bloqueada.headers['retry-after'])).toBeGreaterThan(0)
    expect(limites(bloqueada)).toStrictEqual({
      politica: '"email"; q=5; w=900; pk=:<chave>:',
      restante: '"email"; r=0; t=<s>',
    })
    expect((await entrar(app, 'outra')).status).toBe(200)
  }, 30_000)

  it('20 falhas do mesmo endereço: 429 para qualquer e-mail', async () => {
    for (let i = 0; i < 20; i++) {
      const resposta = await login({ email: `ninguem${i}@example.com`, senha: 'errada' })
      expect(resposta.status).toBe(401)
    }
    expect(retrato(await entrar(app, 'outra'))).toStrictEqual(
      comLimite(erro(429, 'Muitas tentativas. Aguarde alguns minutos.'), 'retry-after'),
    )
  }, 30_000)

  it('entradas certas não contam para o limite', async () => {
    for (let i = 0; i < 6; i++) expect((await entrar(app, 'dono')).status).toBe(200)
  }, 30_000)
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('sessão de %s', (quem, ela) => {
  let cookie: string
  let daOutra: string
  beforeEach(async () => {
    cookie = cookieDe(await entrar(app, quem))
    daOutra = cookieDe(await entrar(app, ela))
  })

  it('GET /api/eu', async () => {
    expect(retrato(await eu(cookie))).toStrictEqual(respostaJson(200, publico(quem)))
  })

  it('POST /api/logout encerra só a própria sessão', async () => {
    const resposta = await pedir(app, 'post', '/api/logout', cookie)
    expect(retrato(resposta)).toStrictEqual(semCorpo([COOKIE_APAGADO]))
    expect((await eu(cookie)).status).toBe(401)
    expect((await eu(daOutra)).status).toBe(200)
  })

  it('POST /api/logout sem cookie ou com cookie ruim responde igual', async () => {
    for (const ruim of ['', 'sessao=lixo']) {
      const resposta = await pedir(app, 'post', '/api/logout', ruim)
      expect(retrato(resposta)).toStrictEqual(semCorpo([COOKIE_APAGADO]))
    }
    expect(await sessoes()).toBe(2)
  })

  const trocar = (corpo: object, comCookie = cookie, em = app) =>
    pedir(em, 'post', '/api/senha', comCookie, corpo)

  it('POST /api/senha troca só a própria senha e encerra as outras sessões', async () => {
    const outroAparelho = cookieDe(await entrar(app, quem))
    const usuarioDela = await banco.usuario.findUniqueOrThrow({
      where: { email: USUARIOS[ela].email },
    })
    const resposta = await trocar({
      senhaAtual: USUARIOS[quem].senha,
      novaSenha: NOVA,
      id: usuarioDela.id,
    })
    expect(retrato(resposta)).toStrictEqual(comLimite(semCorpo([COOKIE_NOVO])))
    expect(limites(resposta)).toStrictEqual({
      politica: '"senha"; q=5; w=900; pk=:<chave>:',
      restante: '"senha"; r=4; t=<s>',
    })
    expect((await eu(cookieDe(resposta))).status).toBe(200)
    expect((await eu(cookie)).status).toBe(401)
    expect((await eu(outroAparelho)).status).toBe(401)
    expect((await eu(daOutra)).status).toBe(200)
    expect((await entrar(app, quem, NOVA)).status).toBe(200)
    expect((await entrar(app, ela)).status).toBe(200)
  })

  it.each([
    ['sem corpo', {}],
    ['nova curta', { senhaAtual: 'x', novaSenha: '123456789' }],
    ['nova longa', { senhaAtual: 'x', novaSenha: 'a'.repeat(201) }],
    ['sem a atual', { novaSenha: NOVA }],
  ])('POST /api/senha inválido: %s', async (_caso, corpo) => {
    const resposta = await trocar(corpo)
    expect(retrato(resposta)).toStrictEqual(
      erro(400, 'A nova senha precisa ter de 10 a 200 caracteres'),
    )
    // Não gasta tentativa
    expect(resposta.headers['ratelimit']).toBeUndefined()
  })

  it('POST /api/senha: 4 erros dão 400 e o 5º encerra a sessão', async () => {
    const errada = { senhaAtual: 'errada', novaSenha: NOVA }
    for (let i = 0; i < 4; i++) {
      expect(retrato(await trocar(errada))).toStrictEqual(comLimite(erro(400, 'Senha atual incorreta')))
    }
    expect(retrato(await trocar(errada))).toStrictEqual(
      comLimite(
        respostaJson(401, { erro: 'Muitas tentativas. Entre novamente.' }, [COOKIE_APAGADO]),
      ),
    )
    expect((await eu(cookie)).status).toBe(401)
    expect((await eu(daOutra)).status).toBe(200)
  }, 30_000)

  it('POST /api/senha: senha trocada por outro pedido no meio é tratada como errada', async () => {
    const emDisputa = novoApp(
      bancoCom(banco, 'usuario', () =>
        banco.usuario.update({
          where: { email: USUARIOS[quem].email },
          data: { senhaHash: 'trocada' },
        }),
      ),
    )
    const resposta = await trocar(
      { senhaAtual: USUARIOS[quem].senha, novaSenha: NOVA },
      cookie,
      emDisputa,
    )
    expect(retrato(resposta)).toStrictEqual(comLimite(erro(400, 'Senha atual incorreta')))
    expect(await sessoes()).toBe(2)
  })
})
