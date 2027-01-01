import type { Request, Response } from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tratarErro } from '@configs/erros'

afterEach(() => vi.restoreAllMocks())

function tratar(erro: unknown, locals: Record<string, unknown> = {}) {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const json = vi.fn()
  const res = { headersSent: false, locals, status: vi.fn(() => ({ json })) }
  tratarErro(erro, {} as Request, res as unknown as Response, vi.fn())
  return { log: log.mock.calls, status: res.status.mock.calls, corpo: json.mock.calls }
}

const SEGREDO = 'salario 123456 senha-ficticia'

describe('erro 500', () => {
  it('o log leva o nome, nunca a mensagem', () => {
    expect(tratar(new TypeError(SEGREDO))).toEqual({
      log: [['Erro interno (TypeError)']],
      status: [[500]],
      corpo: [[{ erro: 'Erro interno' }]],
    })
  })

  it('prefere o código e usa o rótulo da área', () => {
    const erro = Object.assign(new Error(SEGREDO), { code: 'P2002' })
    expect(tratar(erro, { rotuloDoErro: 'Falha na importação' }).log).toEqual([
      ['Falha na importação (P2002)'],
    ])
  })

  it.each([
    [SEGREDO, 'string'],
    [null, 'object'],
  ])('lançado que não é erro (%s) registra só o tipo', (lancado, tipo) => {
    expect(tratar(lancado).log).toEqual([[`Erro interno (${tipo})`]])
  })
})

describe('pedido inválido', () => {
  it('mantém o status e não registra', () => {
    expect(tratar(Object.assign(new Error(SEGREDO), { status: 413 }))).toEqual({
      log: [],
      status: [[413]],
      corpo: [[{ erro: 'Pedido inválido' }]],
    })
  })
})
