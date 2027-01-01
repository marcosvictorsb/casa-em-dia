import { ListarOpcoesController } from '@domains/leitura/controllers'
import { ListarOpcoesInteractor } from '@domains/leitura/usecases'
import { Presenter } from '@protocols/presenter'

export function makeListarOpcoesController() {
  const interactor = new ListarOpcoesInteractor({ presenter: new Presenter() })
  return new ListarOpcoesController({ interactor })
}
