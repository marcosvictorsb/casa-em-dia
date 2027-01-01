import { reservaSchema } from '@domains/privados/schemas'
import type {
  InputCriarReserva,
  CriarReservaInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { camposComErro } from '@shared/validacao'

export class CriarReservaInteractor {
  constructor(private params: CriarReservaInteractorDependencies) {}

  async execute({ usuario, corpo }: InputCriarReserva): Promise<HttpResponse> {
    const { reservas, presenter } = this.params
    const dados = reservaSchema.safeParse(corpo)
    if (!dados.success) {
      return presenter.badRequest('Confira os dados da reserva', camposComErro(dados.error))
    }

    return presenter.created(await reservas.criar(usuario, dados.data))
  }
}
