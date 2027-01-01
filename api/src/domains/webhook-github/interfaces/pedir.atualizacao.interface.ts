import type { PedirAtualizacaoInteractor } from '@domains/webhook-github/usecases'
import type { IPresenter } from '@protocols/presenter'

export interface InputPedirAtualizacao {
  /** Os bytes recebidos. Não é um Buffer se o content type era outro. */
  corpo: unknown
  assinatura: string | undefined
  evento: string | undefined
}

export type PedirAtualizacaoInteractorDependencies = {
  segredo: string
  /** Deixa o aviso para o servidor. Não recebe nada do que chegou. */
  avisar: () => Promise<void>
  presenter: IPresenter
}

export type PedirAtualizacaoControllerDependencies = {
  interactor: Pick<PedirAtualizacaoInteractor, 'execute'>
}
