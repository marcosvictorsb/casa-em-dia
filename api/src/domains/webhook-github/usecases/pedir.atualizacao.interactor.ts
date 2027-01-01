import { WebhookGithubEntity } from '@domains/webhook-github/entity'
import type {
  InputPedirAtualizacao,
  PedirAtualizacaoInteractorDependencies,
} from '@domains/webhook-github/interfaces'
import { pushSchema } from '@domains/webhook-github/schemas'
import type { HttpResponse } from '@protocols/http'

export class PedirAtualizacaoInteractor {
  constructor(private params: PedirAtualizacaoInteractorDependencies) {}

  async execute({ corpo, assinatura, evento }: InputPedirAtualizacao): Promise<HttpResponse> {
    const { segredo, avisar, presenter } = this.params
    // Outro content type (ou corpo vazio) não é lido pelo express.raw
    if (!Buffer.isBuffer(corpo)) {
      return presenter.unsupportedMediaType('Envie o corpo como application/json')
    }
    if (!WebhookGithubEntity.assinaturaConfere(segredo, corpo, assinatura ?? '')) {
      return presenter.unauthorized('Assinatura inválida')
    }

    const dados = lerJson(corpo)
    if (dados === undefined) return presenter.badRequest('JSON inválido')
    if (evento === 'ping') return presenter.ok({ status: 'ok' })

    const push = pushSchema.safeParse(dados)
    const publicar =
      evento === 'push' &&
      push.success &&
      push.data.ref === WebhookGithubEntity.REF_PUBLICADA &&
      !push.data.deleted
    if (!publicar) return presenter.noContent()

    await avisar()
    return presenter.accepted({ status: 'atualização pedida' })
  }
}

function lerJson(corpo: Buffer): unknown {
  try {
    return JSON.parse(corpo.toString('utf8'))
  } catch {
    return undefined
  }
}
