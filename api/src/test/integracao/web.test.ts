import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { criarApp } from '../../app'
import type { Banco } from '@infra/database/banco'
import { lerConfig } from '@configs/config'

let pasta: string

beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), 'telas-'))
  mkdirSync(join(pasta, 'assets'))
  writeFileSync(join(pasta, 'index.html'), '<div id="app"></div>')
  writeFileSync(join(pasta, 'assets', 'app-abc.js'), 'console.log(1)')
  writeFileSync(join(pasta, '.oculto'), 'nao-servir')
})

afterAll(() => rmSync(pasta, { recursive: true, force: true }))

// Nenhum destes pedidos chega ao banco
const app = (producao = true) =>
  criarApp({
    banco: {} as Banco,
    segredoJwt: 'segredo-so-de-teste-com-mais-de-32-caracteres',
    origens: ['https://contas.example.com'],
    producao,
    pastaWeb: producao ? pasta : undefined,
  })

describe('telas em produção', () => {
  it.each(['/', '/lancamentos', '/contas-fixas', '/apis'])('entrega a página em %s', async (url) => {
    const resposta = await request(app()).get(url)
    expect(resposta.status).toBe(200)
    expect(resposta.text).toContain('id="app"')
    expect(resposta.headers['cache-control']).toBe('no-cache')
  })

  it('deixa os arquivos de assets em cache e devolve 404 para o que não existe', async () => {
    const arquivo = await request(app()).get('/assets/app-abc.js')
    expect(arquivo.status).toBe(200)
    expect(arquivo.headers['cache-control']).toContain('immutable')
    expect((await request(app()).get('/assets/antigo.js')).status).toBe(404)
  })

  it.each(['/.oculto', '/..%2f..%2fpackage.json'])('não expõe %s', async (url) => {
    expect((await request(app()).get(url)).text).not.toMatch(/nao-servir|workspaces/)
  })

  it('mantém as rotas /api, sem cair na página', async () => {
    const saude = await request(app()).get('/api/health')
    expect(saude.body).toEqual({ status: 'ok' })
    expect(saude.headers['cache-control']).toBe('no-store')
    expect((await request(app()).get('/api/eu')).status).toBe(401)
    for (const url of ['/api', '/api/nao-existe', '/API/nao-existe']) {
      const resposta = await request(app()).get(url)
      expect(resposta.status).toBe(404)
      expect(resposta.text).not.toContain('id="app"')
    }
  })

  it('envia os cabeçalhos de segurança nas páginas e na API', async () => {
    for (const url of ['/', '/assets/app-abc.js', '/api/health']) {
      const { headers } = await request(app()).get(url)
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
      expect(headers['x-content-type-options']).toBe('nosniff')
      expect(headers['strict-transport-security']).toBeDefined()
      expect(headers['x-powered-by']).toBeUndefined()
    }
  })

  it('no desenvolvimento não serve telas nem força HTTPS', async () => {
    const resposta = await request(app(false)).get('/')
    expect(resposta.status).toBe(404)
    expect(resposta.headers['strict-transport-security']).toBeUndefined()
  })

  it('não sobe sem as telas compiladas', () => {
    expect(() =>
      criarApp({
        banco: {} as Banco,
        segredoJwt: 'x'.repeat(32),
        origens: [],
        producao: true,
        pastaWeb: join(pasta, 'nao-existe'),
      }),
    ).toThrow('npm run build')
  })
})

describe('endereço de escuta', () => {
  const base = { DATABASE_URL: 'mysql://u:s@127.0.0.1:1/b', JWT_SECRET: 'x'.repeat(32) }

  it('é só a própria máquina, a menos que se configure outro', () => {
    expect(lerConfig(base).endereco).toBe('127.0.0.1')
    expect(lerConfig({ ...base, API_HOST: '' }).endereco).toBe('127.0.0.1')
    expect(lerConfig({ ...base, API_HOST: '0.0.0.0' }).endereco).toBe('0.0.0.0')
  })
})
