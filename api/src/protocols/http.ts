/** O que um caso de uso devolve para o controller responder. */
export interface HttpResponse<T = unknown> {
  status: number
  body?: T
}

/** Formato dos erros que as telas esperam. */
export interface CorpoDeErro {
  erro: string
  campos?: string[]
}
