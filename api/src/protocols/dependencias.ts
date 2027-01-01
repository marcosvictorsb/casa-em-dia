import type { RequestHandler } from 'express'
import type { Banco } from '@infra/database/banco'

/** O que as factories recebem do app. Os testes passam o banco e o relógio deles. */
export interface Dependencias {
  banco: Banco
  agora: () => Date
}

export interface DependenciasDasRotas extends Dependencias {
  login: RequestHandler
}
