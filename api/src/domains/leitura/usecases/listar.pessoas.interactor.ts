import type {
  InputListarPessoas,
  ListarPessoasInteractorDependencies,
} from '@domains/leitura/interfaces'
import type { HttpResponse } from '@protocols/http'
import { pessoaDoPapel } from '@shared/pessoa'

export class ListarPessoasInteractor {
  constructor(private params: ListarPessoasInteractorDependencies) {}

  async execute({ usuario }: InputListarPessoas): Promise<HttpResponse> {
    const { pessoas, presenter } = this.params
    const daCasa = await pessoas.daCasa(usuario)
    return presenter.ok(daCasa.map(({ nome, papel }) => ({ nome, pessoa: pessoaDoPapel(papel) })))
  }
}
