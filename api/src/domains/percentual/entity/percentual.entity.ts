import type { UsuarioLogado } from '@shared/usuario'

/**
 * Divisão proporcional de um mês da casa. O percentual é a parte do dono, em
 * pontos base (7000 = 70%).
 */
export class PercentualEntity {
  /** Vale enquanto nenhum mês anterior tiver percentual gravado. */
  static readonly INICIAL = 7000

  static podeSerMudadoPor(usuario: UsuarioLogado) {
    return usuario.papel === 'DONO'
  }
}
