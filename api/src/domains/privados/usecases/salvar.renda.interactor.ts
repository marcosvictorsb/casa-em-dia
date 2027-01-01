import { salvarRendaSchema } from '@domains/privados/schemas'
import type {
  InputSalvarRenda,
  SalvarRendaInteractorDependencies,
} from '@domains/privados/interfaces'
import type { HttpResponse } from '@protocols/http'
import { MENSAGEM_DO_MES, mesDeReferencia } from '@shared/mes'
import { camposComErro } from '@shared/validacao'

export class SalvarRendaInteractor {
  constructor(private params: SalvarRendaInteractorDependencies) {}

  async execute({ usuario, mes, corpo }: InputSalvarRenda): Promise<HttpResponse> {
    const { transacao, presenter } = this.params
    const lido = mesDeReferencia.safeParse(mes)
    if (!lido.success) return presenter.badRequest(MENSAGEM_DO_MES)
    const dados = salvarRendaSchema.safeParse(corpo)
    if (!dados.success) {
      return presenter.badRequest('Confira o salário', camposComErro(dados.error))
    }

    // Um de cada vez, para dois envios juntos não tentarem criar o mesmo mês
    const renda = await transacao.executar(usuario.casaId, ({ rendas }) =>
      rendas.salvar(usuario, lido.data, dados.data.valorCentavos),
    )
    return presenter.ok(renda)
  }
}
