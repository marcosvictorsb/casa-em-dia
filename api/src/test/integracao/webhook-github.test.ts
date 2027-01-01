import { createHmac } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarApp, type Dependencias } from '../../app'
import type { Banco } from '@infra/database/banco'
import { lerConfig } from '@configs/config'

const SEGREDO = 'segredo-do-webhook-so-de-teste-1234567890'
const URL_DO_WEBHOOK = '/api/webhooks/github'
const PUSH = JSON.stringify({ ref: 'refs/heads/main', deleted: false })

let pasta: string
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'avisos-'))
})
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(pasta, { recursive: true, force: true })
})

// Nenhum destes pedidos chega ao banco
const app = (outras: Partial<Dependencias> = {}) =>
  criarApp({
    banco: {} as Banco,
    segredoJwt: 'segredo-so-de-teste-com-mais-de-32-caracteres',
    origens: ['https://contas.example.com'],
    producao: true,
    segredoGithub: SEGREDO,
    pastaAvisos: pasta,
    ...outras,
  })

const assinar = (corpo: string, segredo = SEGREDO) =>
  `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`

interface Envio {
  corpo?: string
  evento?: string
  assinatura?: string | null
  tipo?: string
  em?: ReturnType<typeof app>
}

function enviar({ corpo = PUSH, evento = 'push', assinatura, tipo, em = app() }: Envio = {}) {
  const pedido = request(em)
    .post(URL_DO_WEBHOOK)
    .set('Content-Type', tipo ?? 'application/json')
    .set('X-GitHub-Event', evento)
  if (assinatura !== null) pedido.set('X-Hub-Signature-256', assinatura ?? assinar(corpo))
  return pedido.send(corpo)
}

const avisou = () => existsSync(join(pasta, 'push'))

describe('webhook do GitHub', () => {
  it('push na main grava o aviso, sem nada do que foi recebido', async () => {
    expect((await enviar()).status).toBe(202)
    expect(readdirSync(pasta)).toEqual(['push'])
    expect(readFileSync(join(pasta, 'push'), 'utf8')).toBe('')
    // Um aviso ainda não atendido não atrapalha o próximo
    expect((await enviar()).status).toBe(202)
  })

  it('confere a assinatura sobre os bytes recebidos', async () => {
    const corpo = '{ "ref" : "refs/heads/main",\n "autor": "Jo\\u00e3o é ç" }'
    expect((await enviar({ corpo })).status).toBe(202)
  })

  it.each([
    ['ausente', null],
    ['de outro segredo', assinar(PUSH, 'outro-segredo')],
    ['de outro corpo', assinar(PUSH.replace('main', 'mais'))],
    ['mais curta', 'sha256=abc'],
    ['mais longa', `${assinar(PUSH)}00`],
    ['sem o prefixo', assinar(PUSH).slice(7)],
  ])('recusa assinatura %s', async (_nome, assinatura) => {
    expect((await enviar({ assinatura })).status).toBe(401)
    expect(avisou()).toBe(false)
  })

  it('limita o tamanho do corpo e não o lê sem assinatura', async () => {
    const corpo = 'x'.repeat(6 * 1024 * 1024)
    expect((await enviar({ corpo, assinatura: assinar(corpo) })).status).toBe(413)
    // 401, e não 413: a recusa vem antes da leitura
    expect((await enviar({ corpo, assinatura: null })).status).toBe(401)
  })

  it('aceita corpo maior que o limite das outras rotas', async () => {
    const corpo = JSON.stringify({ ref: 'refs/heads/main', extra: 'x'.repeat(2_000_000) })
    expect((await enviar({ corpo })).status).toBe(202)
  })

  it.each([
    ['outra branch', 'push', { ref: 'refs/heads/teste' }],
    ['tag chamada main', 'push', { ref: 'refs/tags/main' }],
    ['exclusão da main', 'push', { ref: 'refs/heads/main', deleted: true }],
    ['outro evento', 'issues', { ref: 'refs/heads/main' }],
    ['push sem ref', 'push', {}],
  ])('ignora %s', async (_nome, evento, dados) => {
    expect((await enviar({ evento, corpo: JSON.stringify(dados) })).status).toBe(204)
    expect(avisou()).toBe(false)
  })

  it('responde 200 ao ping, sem gravar', async () => {
    expect((await enviar({ evento: 'ping', corpo: '{"zen":"ok"}' })).status).toBe(200)
    expect(avisou()).toBe(false)
  })

  it('recusa JSON inválido e outro content type', async () => {
    expect((await enviar({ corpo: '{"ref":' })).status).toBe(400)
    const tipo = 'application/x-www-form-urlencoded'
    expect((await enviar({ corpo: 'payload=x', tipo })).status).toBe(415)
    expect(avisou()).toBe(false)
  })

  it('recusa corpo comprimido, mesmo assinado', async () => {
    const comprimido = gzipSync(PUSH)
    const assinatura = createHmac('sha256', SEGREDO).update(PUSH).digest('hex')
    const resposta = await request(app())
      .post(URL_DO_WEBHOOK)
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'gzip')
      .set('X-GitHub-Event', 'push')
      .set('X-Hub-Signature-256', `sha256=${assinatura}`)
      .serialize((corpo) => corpo as unknown as string)
      .send(comprimido)
    expect(resposta.status).toBe(415)
    expect(avisou()).toBe(false)
  })

  it('falha ao gravar é 500, sem detalhes na resposta nem segredo no log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const resposta = await enviar({ em: app({ pastaAvisos: join(pasta, 'nao-existe') }) })
    expect(resposta.status).toBe(500)
    expect(resposta.body).toEqual({ erro: 'Erro interno' })
    expect(log).toHaveBeenCalledOnce()
    expect(JSON.stringify(log.mock.calls)).not.toContain(SEGREDO)
  })

  it.each([{ segredoGithub: undefined }, { segredoGithub: '' }, { pastaAvisos: undefined }])(
    'não existe com %j',
    async (falta) => {
      const em = app(falta)
      expect((await enviar({ em })).status).toBe(403)
      const comOrigem = await request(em)
        .post(URL_DO_WEBHOOK)
        .set('Origin', 'https://contas.example.com')
      expect(comOrigem.status).toBe(404)
      expect(avisou()).toBe(false)
    },
  )

  it.each(['/api/login', '/api/lancamentos', '/api/importacoes', '/api/webhooks/outro'])(
    'POST %s continua exigindo Origin, mesmo com assinatura',
    async (url) => {
      const resposta = await request(app())
        .post(url)
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', assinar(PUSH))
        .send(PUSH)
      expect(resposta.status).toBe(403)
    },
  )
})

describe('configuração do webhook', () => {
  const base = { DATABASE_URL: 'mysql://u:s@127.0.0.1:1/b', JWT_SECRET: 'x'.repeat(32) }

  it('fica desligado sem segredo ou com ele vazio', () => {
    expect(lerConfig(base).segredoGithub).toBeUndefined()
    const vazio = lerConfig({ ...base, GITHUB_WEBHOOK_SECRET: '', PASTA_AVISOS: '' })
    expect(vazio.segredoGithub).toBeUndefined()
    expect(vazio.pastaAvisos).toBeUndefined()
  })

  it('aceita 32 caracteres e recusa menos, citando só o nome', () => {
    const segredo = 'a'.repeat(32)
    const lido = lerConfig({ ...base, GITHUB_WEBHOOK_SECRET: segredo, PASTA_AVISOS: '/avisos' })
    expect(lido).toMatchObject({ segredoGithub: segredo, pastaAvisos: '/avisos' })
    expect(() => lerConfig({ ...base, GITHUB_WEBHOOK_SECRET: 'curto-demais' })).toThrow(
      /^Variáveis ausentes ou inválidas no \.env: GITHUB_WEBHOOK_SECRET$/,
    )
  })
})
