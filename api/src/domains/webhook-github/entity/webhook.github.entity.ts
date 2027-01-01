import { createHmac, timingSafeEqual } from 'node:crypto'

export class WebhookGithubEntity {
  static readonly CABECALHO_DA_ASSINATURA = 'x-hub-signature-256'
  static readonly CABECALHO_DO_EVENTO = 'x-github-event'
  /** Só o push nesta branch pede atualização. */
  static readonly REF_PUBLICADA = 'refs/heads/main'

  static assinaturaConfere(segredo: string, corpo: Buffer, recebida: string): boolean {
    const esperada = Buffer.from(
      `sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`,
    )
    const enviada = Buffer.from(recebida)
    // timingSafeEqual lança erro quando os tamanhos são diferentes
    return enviada.length === esperada.length && timingSafeEqual(enviada, esperada)
  }
}
