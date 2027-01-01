import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PedirAtualizacaoInteractor } from '@domains/webhook-github/usecases'
import { Presenter } from '@protocols/presenter'

const SEGREDO = 'segredo-do-webhook-so-de-teste-1234567890'
const PUSH = '{"ref":"refs/heads/main"}'

const avisar = vi.fn(async () => {})
const interactor = new PedirAtualizacaoInteractor({
  segredo: SEGREDO,
  avisar,
  presenter: new Presenter(),
})

beforeEach(() => avisar.mockClear())

const assinar = (corpo: string, segredo = SEGREDO) =>
  `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`

const pedir = (texto = PUSH, evento: string | undefined = 'push', assinatura = assinar(texto)) =>
  interactor.execute({ corpo: Buffer.from(texto), evento, assinatura })

describe('pedir atualização', () => {
  it('no push na main, avisa sem passar nada do que chegou', async () => {
    expect(await pedir()).toEqual({ status: 202, body: { status: 'atualização pedida' } })
    expect(avisar.mock.calls).toEqual([[]])
  })

  it('confere a assinatura sobre os bytes, não sobre o JSON convertido', async () => {
    const corpo = '{ "ref" : "refs/heads/main",\n "autor": "Jo\\u00e3o é ç" }'
    expect((await pedir(corpo)).status).toBe(202)
    const convertido = JSON.stringify(JSON.parse(corpo))
    expect((await pedir(corpo, 'push', assinar(convertido))).status).toBe(401)
  })

  it.each([
    ['vazia', ''],
    ['de outro segredo', assinar(PUSH, 'outro-segredo')],
    ['mais curta', 'sha256=abc'],
    ['mais longa', `${assinar(PUSH)}00`],
    ['sem o prefixo', assinar(PUSH).slice(7)],
  ])('recusa assinatura %s', async (_nome, assinatura) => {
    expect(await pedir(PUSH, 'push', assinatura)).toEqual({
      status: 401,
      body: { erro: 'Assinatura inválida' },
    })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('recusa assinatura ausente', async () => {
    const resposta = await interactor.execute({
      corpo: Buffer.from(PUSH),
      evento: 'push',
      assinatura: undefined,
    })
    expect(resposta.status).toBe(401)
    expect(avisar).not.toHaveBeenCalled()
  })

  it.each([undefined, {}, PUSH])('recusa corpo que não veio em bytes: %j', async (corpo) => {
    const resposta = await interactor.execute({ corpo, evento: 'push', assinatura: assinar(PUSH) })
    expect(resposta).toEqual({
      status: 415,
      body: { erro: 'Envie o corpo como application/json' },
    })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('recusa JSON inválido, já com a assinatura conferida', async () => {
    expect(await pedir('{')).toEqual({ status: 400, body: { erro: 'JSON inválido' } })
    expect((await pedir('{', 'push', 'sha256=0')).status).toBe(401)
    expect(avisar).not.toHaveBeenCalled()
  })

  it('responde ao ping sem avisar', async () => {
    expect(await pedir(PUSH, 'ping')).toEqual({ status: 200, body: { status: 'ok' } })
    expect(avisar).not.toHaveBeenCalled()
  })

  it.each([
    ['outra branch', 'push', '{"ref":"refs/heads/teste"}'],
    ['tag chamada main', 'push', '{"ref":"refs/tags/main"}'],
    ['exclusão da main', 'push', '{"ref":"refs/heads/main","deleted":true}'],
    ['outro evento', 'issues', PUSH],
    ['push sem ref', 'push', '{}'],
    ['JSON que não é objeto', 'push', 'null'],
  ])('ignora %s', async (_nome, evento, corpo) => {
    expect(await pedir(corpo, evento)).toEqual({ status: 204 })
    expect(avisar).not.toHaveBeenCalled()
  })

  it('repassa a falha ao avisar', async () => {
    avisar.mockRejectedValueOnce(new Error('sem pasta'))
    await expect(pedir()).rejects.toThrow('sem pasta')
  })
})
