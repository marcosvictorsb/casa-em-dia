import './env'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { calcularAcerto } from '@financeiro/dominio'
import { SignJWT } from 'jose'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarApp } from './app'
import { criarPrisma, type Banco } from './banco'
import type { TipoDivisao } from './gerado/prisma/client'
import { criarCasaComUsuarios } from './usuarios'

const ORIGEM = 'http://localhost:5173'
const SEGREDO = 'segredo-so-de-teste-com-mais-de-32-caracteres'
const MES = '2026-05'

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

const url = process.env.DATABASE_URL_TESTE ?? ''
let banco: Banco

const novoApp = (producao = false) =>
  criarApp({ banco, segredoJwt: SEGREDO, origens: [ORIGEM], producao })

const entrar = (app: ReturnType<typeof novoApp>, email: string, senha: string) =>
  request(app).post('/api/login').set('Origin', ORIGEM).send({ email, senha })

async function logado(quem: 'DONO' | 'OUTRA') {
  const app = novoApp()
  const resposta = await entrar(
    app,
    ambiente[`USUARIO_${quem}_EMAIL`],
    ambiente[`USUARIO_${quem}_SENHA`],
  )
  expect(resposta.status).toBe(200)
  const cookie = resposta.headers['set-cookie']![0]!.split(';')[0]!
  return (caminho: string) => request(app).get(caminho).set('Cookie', cookie)
}

const ids = { dono: 0, outra: 0, casa: 0 }

async function lancar(
  descricao: string,
  pagoPor: 'dono' | 'outra',
  divisao: TipoDivisao,
  partes: [number, number] | null = null,
  mes = MES,
) {
  await banco.lancamento.create({
    data: {
      casaId: ids.casa,
      pagoPorId: ids[pagoPor],
      descricao,
      categoria: 'Teste',
      data: new Date(`${mes}-10`),
      mes,
      valorCentavos: 10000,
      divisao,
      parteDonoCentavos: partes?.[0],
      parteOutraCentavos: partes?.[1],
    },
  })
}

beforeAll(async () => {
  // Este teste apaga tudo: só roda em banco cujo nome termina em _teste
  if (!url || !new URL(url).pathname.endsWith('_teste')) {
    throw new Error('Defina DATABASE_URL_TESTE no .env apontando para um banco *_teste')
  }
  const raizDaApi = fileURLToPath(new URL('..', import.meta.url))
  const prisma = fileURLToPath(new URL('../../node_modules/.bin/prisma', import.meta.url))
  execFileSync(prisma, ['migrate', 'deploy'], {
    cwd: raizDaApi,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })

  banco = criarPrisma(url)
  await banco.pagamentoAcerto.deleteMany()
  await banco.lancamento.deleteMany()
  await banco.contaFixa.deleteMany()
  await banco.reserva.deleteMany()
  await banco.renda.deleteMany()
  await banco.percentual.deleteMany()
  await banco.usuario.deleteMany()
  await banco.casa.deleteMany()

  await criarCasaComUsuarios(banco, ambiente)
  const usuarios = await banco.usuario.findMany()
  for (const usuario of usuarios) {
    ids[usuario.papel === 'DONO' ? 'dono' : 'outra'] = usuario.id
    ids.casa = usuario.casaId
  }

  await banco.percentual.create({ data: { casaId: ids.casa, mes: MES, percentualDono: 7000 } })
  for (const [pessoa, salario] of [
    ['dono', 700000],
    ['outra', 300000],
  ] as const) {
    await banco.renda.create({
      data: { usuarioId: ids[pessoa], mes: MES, valorCentavos: salario },
    })
    await banco.reserva.create({
      data: { usuarioId: ids[pessoa], mes: MES, descricao: `reserva ${pessoa}`, valorCentavos: 1 },
    })
  }

  for (const pessoa of ['dono', 'outra'] as const) {
    const outra = pessoa === 'dono' ? 'outra' : 'dono'
    const so = (p: 'dono' | 'outra') => (p === 'dono' ? 'SO_DONO' : 'SO_OUTRA')
    const tudoDe = (p: 'dono' | 'outra'): [number, number] =>
      p === 'dono' ? [10000, 0] : [0, 10000]
    await lancar(`${pessoa} pessoal`, pessoa, so(pessoa))
    await lancar(`${pessoa} pessoal personalizado`, pessoa, 'PERSONALIZADO', tudoDe(pessoa))
    await lancar(`${pessoa} pagou para ${outra}`, pessoa, so(outra))
    await lancar(`${pessoa} pagou tudo de ${outra}`, pessoa, 'PERSONALIZADO', tudoDe(outra))
    await lancar(`${pessoa} proporcional`, pessoa, 'PROPORCIONAL')
    await lancar(`${pessoa} meio`, pessoa, 'MEIO')
    await lancar(`${pessoa} dividido`, pessoa, 'PERSONALIZADO', [6000, 4000])
  }
}, 60_000)

afterAll(async () => {
  await banco?.$disconnect()
})

describe.each([
  ['DONO', 'dono', 'outra', 700000],
  ['OUTRA', 'outra', 'dono', 300000],
] as const)('privacidade: %s', (papel, eu, ela, meuSalario) => {
  it('lê só o próprio salário, mesmo pedindo o id da outra pessoa', async () => {
    const get = await logado(papel)
    for (const extra of ['', `&usuarioId=${ids[ela]}&id=${ids[ela]}`]) {
      const resposta = await get(`/api/rendas?mes=${MES}${extra}`)
      expect(resposta.status).toBe(200)
      expect(resposta.body).toEqual([
        { id: expect.any(Number), mes: MES, valorCentavos: meuSalario },
      ])
    }
  })

  it('lê só as próprias reservas', async () => {
    const get = await logado(papel)
    const resposta = await get(`/api/reservas?mes=${MES}&usuarioId=${ids[ela]}`)
    expect(resposta.body.map((r: { descricao: string }) => r.descricao)).toEqual([`reserva ${eu}`])
  })

  it('não lê gasto pessoal da outra pessoa e lê todo o resto', async () => {
    const get = await logado(papel)
    const resposta = await get(`/api/lancamentos?mes=${MES}&pagoPorId=${ids[ela]}`)
    expect(resposta.status).toBe(200)

    const descricoes = resposta.body.map((l: { descricao: string }) => l.descricao)
    const compartilhados = (p: string, o: string) => [
      `${p} pagou para ${o}`,
      `${p} pagou tudo de ${o}`,
      `${p} proporcional`,
      `${p} meio`,
      `${p} dividido`,
    ]
    expect(descricoes.sort()).toEqual(
      [
        `${eu} pessoal`,
        `${eu} pessoal personalizado`,
        ...compartilhados(eu, ela),
        ...compartilhados(ela, eu),
      ].sort(),
    )
    // A resposta serve de entrada para o domínio
    expect(() => calcularAcerto(resposta.body, 7000)).not.toThrow()
  })

  it('não vê proporcional da outra pessoa em mês com 0% para si', async () => {
    const mes = papel === 'DONO' ? '2026-06' : '2026-07'
    await banco.percentual.create({
      data: { casaId: ids.casa, mes, percentualDono: papel === 'DONO' ? 0 : 10000 },
    })
    await lancar('proporcional dela', ela, 'PROPORCIONAL', null, mes)
    await lancar('proporcional meu', eu, 'PROPORCIONAL', null, mes)

    const resposta = await (await logado(papel))(`/api/lancamentos?mes=${mes}`)
    expect(resposta.body.map((l: { descricao: string }) => l.descricao)).toEqual([
      'proporcional meu',
    ])
  })

  it('/api/eu devolve só os próprios dados, sem hash', async () => {
    const resposta = await (await logado(papel))(`/api/eu`)
    expect(resposta.body).toEqual({
      nome: ambiente[`USUARIO_${papel}_NOME`],
      email: ambiente[`USUARIO_${papel}_EMAIL`],
      pessoa: eu,
    })
  })
})

describe('login', () => {
  const email = ambiente.USUARIO_DONO_EMAIL
  const senha = ambiente.USUARIO_DONO_SENHA

  it('guarda a senha só como Argon2', async () => {
    for (const usuario of await banco.usuario.findMany()) {
      expect(usuario.senhaHash).toMatch(/^\$argon2id\$/)
    }
  })

  it('usa cookie httpOnly, SameSite=Strict, de 7 dias e Secure só em produção', async () => {
    for (const producao of [false, true]) {
      const resposta = await entrar(novoApp(producao), email, senha)
      const cookie = resposta.headers['set-cookie']![0]!
      expect(cookie).toContain('HttpOnly')
      expect(cookie).toContain('SameSite=Strict')
      expect(cookie).toContain('Max-Age=604800')
      expect(cookie.includes('Secure')).toBe(producao)
      expect(JSON.stringify(resposta.body)).not.toMatch(/senha|argon|token/i)
    }
  })

  it('responde igual para senha errada e e-mail inexistente', async () => {
    const app = novoApp()
    const errada = await entrar(app, email, 'errada')
    const inexistente = await entrar(app, 'ninguem@example.com', 'errada')
    expect([errada.status, inexistente.status]).toEqual([401, 401])
    expect(errada.body).toEqual(inexistente.body)
    expect(errada.headers['set-cookie']).toBeUndefined()
  })

  it('valida o corpo', async () => {
    const app = novoApp()
    expect((await entrar(app, 'sem-arroba', 'x')).status).toBe(400)
    const quebrado = await request(app)
      .post('/api/login')
      .set('Origin', ORIGEM)
      .type('json')
      .send('{')
    expect(quebrado.status).toBe(400)
  })

  it('bloqueia depois de 5 falhas, mesmo com a senha certa', async () => {
    const app = novoApp()
    for (let i = 0; i < 5; i++) expect((await entrar(app, email, 'errada')).status).toBe(401)
    expect((await entrar(app, email, senha)).status).toBe(429)
    // Insistir depois do bloqueio não pode gastar o limite do endereço
    for (let i = 0; i < 20; i++) await entrar(app, email, 'errada')
    // A outra pessoa, no mesmo computador, continua entrando
    const outra = await entrar(app, ambiente.USUARIO_OUTRA_EMAIL, ambiente.USUARIO_OUTRA_SENHA)
    expect(outra.status).toBe(200)
  })

  it('limita também o total de falhas por endereço', async () => {
    const app = novoApp()
    for (let i = 0; i < 20; i++) await entrar(app, `alvo${i}@example.com`, 'errada')
    expect((await entrar(app, email, senha)).status).toBe(429)
  })

  it.each(['/api/login', '/api/logout'])('recusa %s de outra origem ou sem origem', async (rota) => {
    const app = novoApp()
    const corpo = { email, senha }
    const deFora = await request(app).post(rota).set('Origin', 'http://mal.example').send(corpo)
    const semOrigem = await request(app).post(rota).send(corpo)
    expect([deFora.status, semOrigem.status]).toEqual([403, 403])
    expect(deFora.headers['set-cookie']).toBeUndefined()
  })

  it('logout apaga o cookie', async () => {
    const resposta = await request(novoApp()).post('/api/logout').set('Origin', ORIGEM)
    expect(resposta.status).toBe(204)
    expect(resposta.headers['set-cookie']![0]).toMatch(/^sessao=;.*Expires=Thu, 01 Jan 1970/)
  })

  it.each(['/api/eu', '/api/rendas', '/api/reservas', '/api/lancamentos'])(
    '%s exige token válido',
    async (rota) => {
      const assinar = (segredo: string, expira: string) =>
        new SignJWT()
          .setProtectedHeader({ alg: 'HS256' })
          .setSubject(String(ids.dono))
          .setExpirationTime(expira)
          .sign(new TextEncoder().encode(segredo))
      const semAssinatura = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(
        `{"sub":"${ids.dono}","exp":9999999999}`,
      ).toString('base64url')}.`

      const app = novoApp()
      const caminho = `${rota}?mes=${MES}`
      expect((await request(app).get(caminho)).status).toBe(401)
      for (const token of [
        await assinar('outro-segredo-com-mais-de-32-caracteres!!', '1h'),
        await assinar(SEGREDO, '-1h'),
        semAssinatura,
      ]) {
        const resposta = await request(app).get(caminho).set('Cookie', `sessao=${token}`)
        expect(resposta.status).toBe(401)
      }
    },
  )

  it('exige o mês nas consultas', async () => {
    const get = await logado('DONO')
    for (const rota of ['/api/rendas', '/api/reservas?mes=2026-13', '/api/lancamentos?mes=a']) {
      expect((await get(rota)).status).toBe(400)
    }
  })
})

describe('criar usuários', () => {
  it('falha dizendo o que falta, sem criar nada', async () => {
    await expect(criarCasaComUsuarios(banco, { CASA_NOME: 'x' })).rejects.toThrow(
      /USUARIO_DONO_SENHA/,
    )
  })

  it('não repete quando já há usuários', async () => {
    await expect(criarCasaComUsuarios(banco, ambiente)).rejects.toThrow(/Já existem/)
    expect(await banco.usuario.count()).toBe(2)
  })
})

describe('restrições do banco', () => {
  it('recusa terceira pessoa na casa e partes que não somam o total', async () => {
    await expect(
      banco.usuario.create({
        data: { casaId: ids.casa, papel: 'DONO', nome: 'c', email: 'c@example.com', senhaHash: 'x' },
      }),
    ).rejects.toThrow()
    await expect(lancar('errado', 'dono', 'PERSONALIZADO', [1, 1])).rejects.toThrow()
    await expect(lancar('errado', 'dono', 'MEIO', [5000, 5000])).rejects.toThrow()
  })
})
