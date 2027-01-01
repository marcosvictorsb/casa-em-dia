import { ReservaEntity } from '@domains/privados/entity'
import { reservaSchema } from '@domains/privados/schemas'
import type {
  InputAtualizarReserva,
  AtualizarReservaInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { camposComErro } from '@shared/validacao'

export class AtualizarReservaInteractor {
  constructor(private params: AtualizarReservaInteractorDependencies) {}

  async execute({ usuario, id, corpo }: InputAtualizarReserva): Promise<HttpResponse> {
    const { reservas, presenter } = this.params
    // Os dados são conferidos antes de procurar a reserva
    const dados = reservaSchema.safeParse(corpo)
    if (!dados.success) {
      return presenter.badRequest('Confira os dados da reserva', camposComErro(dados.error))
    }

    const lido = ReservaEntity.idDe(id)
    if (lido === null || !(await reservas.atualizar(usuario, lido, dados.data))) {
      return presenter.notFound('Reserva não encontrada')
    }
    return presenter.ok({ id: lido, ...dados.data })
  }
}
