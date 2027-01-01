// Webhook do GitHub. Nenhum pedido chega ao banco.
import { createHmac } from 'node:crypto'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  erro,
  novoApp,
  ORIGEM,
  respostaJson,
  retrato,
  semCorpo,
  type Banco,
  type Dependencias,
} from '../apoio/contrato'

const SEGREDO_DO_WEBHOOK = 'segredo-do-webhook-so-de-teste-1234567890'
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

const app = (extras: Partial<Dependencias> = {}) =>
  novoApp({} as Banco, { segredoGithub: SEGREDO_DO_WEBHOOK, pastaAvisos: pasta, ...extras })

const assinar = (corpo: string) =>
  `sha256=${createHmac('sha256', SEGREDO_DO_WEBHOOK).update(corpo).digest('hex')}`

function enviar(
  corpo = PUSH,
  { evento = 'push', assinatura = assinar(corpo), tipo = 'application/json', em = app() } = {},
) {
  const pedido = request(em)
    .post(URL_DO_WEBHOOK)
    .set('Content-Type', tipo)
    .set('X-GitHub-Event', evento)
  if (assinatura) pedido.set('X-Hub-Signature-256', assinatura)
  return pedido.send(corpo)
}

const avisos = () => readdirSync(pasta)

describe('POST /api/webhooks/github', () => {
  it('push na main', async () => {
    expect(retrato(await enviar())).toStrictEqual(
      respostaJson(202, { status: 'atualização pedida' }),
    )
    expect(avisos()).toStrictEqual(['push'])
  })

  it('ping', async () => {
    const resposta = await enviar('{}', { evento: 'ping' })
    expect(retrato(resposta)).toStrictEqual(respostaJson(200, { status: 'ok' }))
    expect(avisos()).toStrictEqual([])
  })

  it.each([
    ['outro ramo', 'push', '{"ref":"refs/heads/outro"}'],
    ['ramo apagado', 'push', '{"ref":"refs/heads/main","deleted":true}'],
    ['outro evento', 'issues', PUSH],
    ['corpo sem ref', 'push', '{}'],
  ])('ignora %s', async (_caso, evento, corpo) => {
    expect(retrato(await enviar(corpo, { evento }))).toStrictEqual(semCorpo())
    expect(avisos()).toStrictEqual([])
  })

  it('erros', async () => {
    const invalida = erro(401, 'Assinatura inválida')
    expect(retrato(await enviar(PUSH, { assinatura: '' }))).toStrictEqual(invalida)
    expect(retrato(await enviar(PUSH, { assinatura: 'sha256=0' }))).toStrictEqual(invalida)
    expect(retrato(await enviar(PUSH, { assinatura: assinar('outro') }))).toStrictEqual(invalida)
    expect(retrato(await enviar(PUSH, { tipo: 'text/plain' }))).toStrictEqual(
      erro(415, 'Envie o corpo como application/json'),
    )
    expect(retrato(await enviar('{'))).toStrictEqual(erro(400, 'JSON inválido'))
    const grande = JSON.stringify({ x: 'a'.repeat(5 * 1024 * 1024) })
    expect(retrato(await enviar(grande))).toStrictEqual(erro(413, 'Pedido inválido'))
    expect(avisos()).toStrictEqual([])
  })

  it('não conseguir gravar o aviso é 500', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const em = app({ pastaAvisos: join(pasta, 'nao-existe') })
    expect(retrato(await enviar(PUSH, { em }))).toStrictEqual(erro(500, 'Erro interno'))
    expect(log).toHaveBeenCalledTimes(1)
  })

  it('sem configuração o endereço não existe', async () => {
    for (const extras of [{ segredoGithub: undefined }, { pastaAvisos: undefined }]) {
      const em = app(extras)
      expect(retrato(await enviar(PUSH, { em }))).toStrictEqual(erro(403, 'Origem não permitida'))
      const daTela = await request(em).post(URL_DO_WEBHOOK).set('Origin', ORIGEM)
      expect(daTela.status).toBe(404)
    }
  })
})
