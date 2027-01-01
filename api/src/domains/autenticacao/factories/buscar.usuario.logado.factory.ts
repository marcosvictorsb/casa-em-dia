import { BuscarUsuarioLogadoController } from '@domains/autenticacao/controllers'
import { BuscarUsuarioLogadoInteractor } from '@domains/autenticacao/usecases'
import { Presenter } from '@protocols/presenter'

export function makeBuscarUsuarioLogadoController() {
  const interactor = new BuscarUsuarioLogadoInteractor({ presenter: new Presenter() })
  return new BuscarUsuarioLogadoController({ interactor })
}
