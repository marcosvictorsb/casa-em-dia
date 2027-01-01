import { ListarPessoasController } from '@domains/leitura/controllers'
import { PessoaRepository } from '@domains/leitura/repository'
import { ListarPessoasInteractor } from '@domains/leitura/usecases'
import type { Dependencias } from '@protocols/dependencias'
import { Presenter } from '@protocols/presenter'

export function makeListarPessoasController({ banco }: Dependencias) {
  const interactor = new ListarPessoasInteractor({
    pessoas: new PessoaRepository(banco),
    presenter: new Presenter(),
  })
  return new ListarPessoasController({ interactor })
}
