import type { ListarPessoasInteractor } from '@domains/leitura/usecases'
import type { IPresenter } from '@protocols/presenter'
import type { UsuarioLogado } from '@shared/usuario'
import type { IPessoaRepository } from './default.interfaces'

export interface InputListarPessoas {
  usuario: UsuarioLogado
}

export type ListarPessoasInteractorDependencies = {
  pessoas: IPessoaRepository
  presenter: IPresenter
}

export type ListarPessoasControllerDependencies = {
  interactor: Pick<ListarPessoasInteractor, 'execute'>
}
