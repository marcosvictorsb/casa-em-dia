import '@configs/env'
import { SignJWT } from 'jose'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { criarApp } from './app'
import type { Banco } from '@infra/database/banco'
import { lerConfig } from '@configs/config'
import { esvaziar, prepararBancoDeTeste } from './test/apoio/banco-de-teste'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories'

const ORIGEM = 'http://localhost:5173'
const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'
const NOVA = 'senha-ficticia-nova'

// Dados fictícios
const ambiente = {
  CASA_NOME: 'Casa de teste',
  USUARIO_DONO_NOME: 'Ana Teste',
  USUARIO_DONO_EMAIL: 'ana@example.com',
  USUARIO_DONO_SENHA: 'senha-ficticia-ana',
  USUARIO_OUTRA_NOME: 'Bia Teste',
  USUARIO_OUTRA_EMAIL: 'bia@example.com',
  USUARIO_OUTRA_SENHA: 'senha-ficticia-bia',
}

type Quem = 'DONO' | 'OUTRA'
type App = ReturnType<typeof criarApp>

let banco: Banco

const novoApp = () => criarApp({ banco, segredoJwt: SEGREDO, origens: [ORIGEM], producao: false })

const email = (quem: Quem) => ambiente[`USUARIO_${quem}_EMAIL`]
const senha = (quem: Quem) => ambiente[`USUARIO_${quem}_SENHA`]

const entrar = (app: App, quem: Quem, comSenha = senha(quem)) =>
  request(app).post('/api/login').set('Origin', ORIGEM).send({ email: email(quem), senha: comSenha })

const cookieDaResposta = (resposta: request.Response) =>
  resposta.headers['set-cookie']![0]!.split(';')[0]!

async function cookieDe(app: App, quem: Quem, comSenha?: string) {
  const resposta = await entrar(app, quem, comSenha)
  expect(resposta.status).toBe(200)
  return cookieDaResposta(resposta)
}

const eu = (app: App, cookie: string) => request(app).get('/api/eu').set('Cookie', cookie)

const sair = (app: App, cookie: string) =>
  request(app).post('/api/logout').set('Origin', ORIGEM).set('Cookie', cookie)

const trocar = (app: App, cookie: string, corpo: object) =>
  request(app).post('/api/senha').set('Origin', ORIGEM).set('Cookie', cookie).send(corpo)

beforeAll(() => {
  banco = prepararBancoDeTeste()
})

beforeEach(async () => {
  await esvaziar(banco)
  await criarCasaComUsuarios(banco, ambiente)
})

afterAll(async () => {
  await banco?.$disconnect()
})

describe.each([
  ['DONO', 'OUTRA'],
  ['OUTRA', 'DONO'],
] as const)('sessão e senha: %s', (quem, ela) => {
  it('sair invalida no servidor só o token usado', async () => {
    const app = novoApp()
    const usado = await cookieDe(app, quem)
    const outroAparelho = await cookieDe(app, quem)
    const daOutra = await cookieDe(app, ela)

    expect((await sair(app, usado)).status).toBe(204)

    expect((await eu(app, usado)).status).toBe(401)
    expect((await eu(app, outroAparelho)).status).toBe(200)
    expect((await eu(app, daOutra)).status).toBe(200)
  })

  it('entrar de novo encerra a sessão do cookie anterior', async () => {
    const app = novoApp()
    const anterior = await cookieDe(app, quem)
    const outroAparelho = await cookieDe(app, quem)
    const daOutra = await cookieDe(app, ela)

    const falha = await entrar(app, quem, 'errada').set('Cookie', anterior)
    expect(falha.status).toBe(401)
    expect((await eu(app, anterior)).status).toBe(200)

    const resposta = await entrar(app, quem).set('Cookie', anterior)
    expect(resposta.status).toBe(200)
    expect((await eu(app, anterior)).status).toBe(401)
    expect((await eu(app, cookieDaResposta(resposta))).status).toBe(200)
    expect((await eu(app, outroAparelho)).status).toBe(200)
    expect((await eu(app, daOutra)).status).toBe(200)
  })

  it('trocar a senha derruba todas as sessões e entrega uma nova', async () => {
    const app = novoApp()
    const atual = await cookieDe(app, quem)
    const antiga = await cookieDe(app, quem)
    const daOutra = await cookieDe(app, ela)
    const outraPessoa = await banco.usuario.findUniqueOrThrow({ where: { email: email(ela) } })

    // O id da outra pessoa no corpo não muda de quem é a senha
    const resposta = await trocar(app, atual, {
      senhaAtual: senha(quem),
      novaSenha: NOVA,
      id: outraPessoa.id,
      email: email(ela),
    })
    expect(resposta.status).toBe(204)
    const nova = cookieDaResposta(resposta)
    expect(resposta.headers['set-cookie']![0]).toContain('HttpOnly')
    expect(resposta.headers['set-cookie']![0]).toContain('SameSite=Strict')

    expect((await eu(app, nova)).status).toBe(200)
    expect((await eu(app, atual)).status).toBe(401)
    expect((await eu(app, antiga)).status).toBe(401)
    expect((await eu(app, daOutra)).status).toBe(200)
    expect((await entrar(app, quem)).status).toBe(401)
    expect((await entrar(app, quem, NOVA)).status).toBe(200)
    expect((await entrar(app, ela)).status).toBe(200)

    const depois = await banco.usuario.findUniqueOrThrow({ where: { email: email(quem) } })
    expect(depois.senhaHash).toMatch(/^\$argon2id\$/)
    expect(
      (await banco.usuario.findUniqueOrThrow({ where: { id: outraPessoa.id } })).senhaHash,
    ).toBe(outraPessoa.senhaHash)
  })

  it('não troca sem a senha atual certa ou com senha nova curta', async () => {
    const app = novoApp()
    const cookie = await cookieDe(app, quem)
    const antiga = await cookieDe(app, quem)

    for (const corpo of [
      { novaSenha: NOVA },
      { senhaAtual: senha(ela), novaSenha: NOVA },
      { senhaAtual: senha(quem), novaSenha: '123456789' },
      { senhaAtual: senha(quem), novaSenha: 'x'.repeat(201) },
    ]) {
      expect((await trocar(app, cookie, corpo)).status).toBe(400)
    }
    expect((await eu(app, antiga)).status).toBe(200)
    expect((await entrar(app, quem)).status).toBe(200)
  })

  it('na quinta senha atual errada encerra só a sessão que errou', async () => {
    const app = novoApp()
    const roubado = await cookieDe(app, quem)
    const daDona = await cookieDe(app, quem)
    const daOutra = await cookieDe(app, ela)
    const errada = { senhaAtual: 'errada', novaSenha: NOVA }

    for (let i = 0; i < 4; i++) expect((await trocar(app, roubado, errada)).status).toBe(400)
    expect((await eu(app, roubado)).status).toBe(200)
    const quinta = await trocar(app, roubado, errada)
    expect(quinta.status).toBe(401)
    expect(quinta.headers['set-cookie']![0]).toMatch(/^sessao=;/)
    expect((await eu(app, roubado)).status).toBe(401)
    const certa = { senhaAtual: senha(quem), novaSenha: NOVA }
    expect((await trocar(app, roubado, certa)).status).toBe(401)

    expect((await eu(app, daOutra)).status).toBe(200)
    expect((await trocar(app, daDona, certa)).status).toBe(204)
  })

  it('senha nova inválida não gasta tentativa', async () => {
    const app = novoApp()
    const cookie = await cookieDe(app, quem)

    for (let i = 0; i < 8; i++) {
      const resposta = await trocar(app, cookie, { senhaAtual: 'errada', novaSenha: 'curta' })
      expect(resposta.status).toBe(400)
    }
    const certa = { senhaAtual: senha(quem), novaSenha: NOVA }
    expect((await trocar(app, cookie, certa)).status).toBe(204)
  })

  it('exige login e origem da própria tela', async () => {
    const app = novoApp()
    const cookie = await cookieDe(app, quem)
    const corpo = { senhaAtual: senha(quem), novaSenha: NOVA }

    expect((await trocar(app, '', corpo)).status).toBe(401)
    const deFora = await request(app)
      .post('/api/senha')
      .set('Origin', 'http://mal.example')
      .set('Cookie', cookie)
      .send(corpo)
    expect(deFora.status).toBe(403)
    expect((await entrar(app, quem)).status).toBe(200)
  })

  it('recusa token assinado sem sessão registrada ou com a sessão da outra pessoa', async () => {
    const app = novoApp()
    await cookieDe(app, ela)
    const usuario = await banco.usuario.findUniqueOrThrow({ where: { email: email(quem) } })
    const sessaoDaOutra = await banco.sessao.findFirstOrThrow()
    const assinar = (jti?: string) => {
      const token = new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(usuario.id))
        .setExpirationTime('1h')
      if (jti) token.setJti(jti)
      return token.sign(new TextEncoder().encode(SEGREDO))
    }

    for (const jti of [undefined, 'nao-existe', sessaoDaOutra.id]) {
      expect((await eu(app, `sessao=${await assinar(jti)}`)).status).toBe(401)
    }
    // Nem o logout com esse token alcança a sessão alheia
    await sair(app, `sessao=${await assinar(sessaoDaOutra.id)}`)
    expect(await banco.sessao.count()).toBe(1)
  })
})

describe('sessões guardadas', () => {
  it('recusa a vencida no banco e a apaga no login seguinte', async () => {
    const app = novoApp()
    const cookie = await cookieDe(app, 'DONO')
    await banco.sessao.updateMany({ data: { expiraEm: new Date(Date.now() - 1000) } })

    expect((await eu(app, cookie)).status).toBe(401)
    await cookieDe(app, 'DONO')
    expect(await banco.sessao.count()).toBe(1)
  })
})

describe('limite de login atrás de proxy', () => {
  const base = { DATABASE_URL: 'mysql://u@localhost/x', JWT_SECRET: SEGREDO }
  const comProxy = (valor?: string) => {
    const app = novoApp()
    app.set('trust proxy', lerConfig({ ...base, TRUST_PROXY: valor }).proxy)
    return app
  }
  const falhar = (app: App, ip: string, alvo: string) =>
    request(app)
      .post('/api/login')
      .set('Origin', ORIGEM)
      .set('X-Forwarded-For', ip)
      .send({ email: alvo, senha: 'errada' })

  it('por padrão ignora X-Forwarded-For', async () => {
    const app = comProxy()
    for (let i = 0; i < 20; i++) await falhar(app, `203.0.113.${i}`, `alvo${i}@example.com`)
    expect((await falhar(app, '198.51.100.1', email('DONO'))).status).toBe(429)
  })

  it('com um proxy confiável, conta por visitante e ignora o que ele inventa', async () => {
    const app = comProxy('1')
    // O proxy acrescenta o endereço real no fim do cabeçalho
    for (let i = 0; i < 20; i++) {
      await falhar(app, `192.0.2.${i}, 203.0.113.7`, `alvo${i}@example.com`)
    }
    expect((await falhar(app, '203.0.113.7', email('DONO'))).status).toBe(429)
    expect((await falhar(app, '198.51.100.1', email('DONO'))).status).toBe(401)
  })

  it('lê TRUST_PROXY e recusa valores inseguros ou inválidos', () => {
    const proxy = (valor?: string) => lerConfig({ ...base, TRUST_PROXY: valor }).proxy
    expect([proxy(), proxy(''), proxy('false'), proxy('2'), proxy('loopback')]).toEqual([
      false,
      false,
      false,
      2,
      'loopback',
    ])
    expect(() => proxy('true')).toThrow(/TRUST_PROXY/)
    expect(() => comProxy('qualquer')).toThrow()
    for (const tudo of ['0.0.0.0/0', '::/0', 'loopback, 0.0.0.0/0', '0.0.0.0/0.0.0.0']) {
      expect(() => proxy(tudo)).toThrow(/TRUST_PROXY/)
    }
    expect(proxy('10.0.0.0/8')).toBe('10.0.0.0/8')
  })

  it('lê APP_ORIGIN e a exige em produção', () => {
    const lido = lerConfig({ ...base, APP_ORIGIN: 'https://contas.example.com/' })
    expect(lido.origens).toEqual(['https://contas.example.com'])
    expect(() => lerConfig({ ...base, NODE_ENV: 'production' })).toThrow(/APP_ORIGIN/)
    for (const semHttp of ['localhost:5173', 'ftp://contas.example.com', 'file:///tmp']) {
      expect(() => lerConfig({ ...base, APP_ORIGIN: semHttp })).toThrow(/APP_ORIGIN/)
    }
  })
})
