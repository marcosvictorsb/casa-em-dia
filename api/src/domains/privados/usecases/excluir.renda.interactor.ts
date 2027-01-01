import type {
  InputExcluirRenda,
  ExcluirRendaInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'

export class ExcluirRendaInteractor {
  constructor(private params: ExcluirRendaInteractorDependencies) {}

  async execute({ usuario, mes }: InputExcluirRenda): Promise<HttpResponse> {
    const { rendas, presenter } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)

    const excluiu = await rendas.excluir(usuario, lido.data)
    return excluiu ? presenter.noContent() : presenter.notFound('Salário não encontrado')
  }
}
