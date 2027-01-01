import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PedirAtualizacaoController } from '@domains/webhook-github/controllers'
import type { ConfiguracaoDoWebhook } from '@domains/webhook-github/interfaces'
import { PedirAtualizacaoInteractor } from '@domains/webhook-github/usecases'
import { Presenter } from '@protocols/presenter'

export function makePedirAtualizacaoController({ segredo, pastaAvisos }: ConfiguracaoDoWebhook) {
  const interactor = new PedirAtualizacaoInteractor({
    segredo,
    // Nome fixo e sem conteúdo: nada do que chegou é usado pelo servidor
    avisar: () => writeFile(join(pastaAvisos, 'push'), ''),
    presenter: new Presenter(),
  })
  return new PedirAtualizacaoController({ interactor })
}
