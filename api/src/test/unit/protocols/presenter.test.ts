import { describe, expect, it } from 'vitest'
import { Presenter } from '@protocols/presenter'

describe('Presenter', () => {
  const presenter = new Presenter()

  it('devolve os sucessos com o status de cada um', () => {
    expect(presenter.ok({ a: 1 })).toEqual({ status: 200, body: { a: 1 } })
    expect(presenter.created({ a: 1 })).toEqual({ status: 201, body: { a: 1 } })
    expect(presenter.accepted({ a: 1 })).toEqual({ status: 202, body: { a: 1 } })
    expect(presenter.noContent()).toStrictEqual({ status: 204 })
  })

  it('devolve os erros no formato { erro, campos }', () => {
    expect(presenter.badRequest('Confira', ['mes'])).toStrictEqual({
      status: 400,
      body: { erro: 'Confira', campos: ['mes'] },
    })
    expect(presenter.badRequest('Confira')).toStrictEqual({ status: 400, body: { erro: 'Confira' } })
    expect(presenter.unauthorized('Entre')).toStrictEqual({ status: 401, body: { erro: 'Entre' } })
    expect(presenter.forbidden('Não pode')).toStrictEqual({
      status: 403,
      body: { erro: 'Não pode' },
    })
    expect(presenter.notFound('Não achei')).toStrictEqual({
      status: 404,
      body: { erro: 'Não achei' },
    })
    expect(presenter.conflict('Mudou')).toStrictEqual({ status: 409, body: { erro: 'Mudou' } })
    expect(presenter.conflict('Ainda não', ['mes'])).toStrictEqual({
      status: 409,
      body: { erro: 'Ainda não', campos: ['mes'] },
    })
    expect(presenter.unsupportedMediaType('Outro')).toStrictEqual({
      status: 415,
      body: { erro: 'Outro' },
    })
  })
})
