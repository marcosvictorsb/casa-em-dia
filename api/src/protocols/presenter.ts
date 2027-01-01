import type { CorpoDeErro, HttpResponse } from './http'

export interface IPresenter {
  ok<T>(body: T): HttpResponse<T>
  created<T>(body: T): HttpResponse<T>
  accepted<T>(body: T): HttpResponse<T>
  noContent(): HttpResponse<never>
  badRequest(erro: string, campos?: string[]): HttpResponse<CorpoDeErro>
  unauthorized(erro: string): HttpResponse<CorpoDeErro>
  forbidden(erro: string): HttpResponse<CorpoDeErro>
  notFound(erro: string): HttpResponse<CorpoDeErro>
  conflict(erro: string, campos?: string[]): HttpResponse<CorpoDeErro>
  unsupportedMediaType(erro: string): HttpResponse<CorpoDeErro>
}

export class Presenter implements IPresenter {
  ok<T>(body: T) {
    return { status: 200, body }
  }

  created<T>(body: T) {
    return { status: 201, body }
  }

  accepted<T>(body: T) {
    return { status: 202, body }
  }

  noContent() {
    return { status: 204 }
  }

  badRequest(erro: string, campos?: string[]) {
    return { status: 400, body: campos ? { erro, campos } : { erro } }
  }

  unauthorized(erro: string) {
    return { status: 401, body: { erro } }
  }

  forbidden(erro: string) {
    return { status: 403, body: { erro } }
  }

  notFound(erro: string) {
    return { status: 404, body: { erro } }
  }

  conflict(erro: string, campos?: string[]) {
    return { status: 409, body: campos ? { erro, campos } : { erro } }
  }

  unsupportedMediaType(erro: string) {
    return { status: 415, body: { erro } }
  }
}
