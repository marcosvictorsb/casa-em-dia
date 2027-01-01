export const DURACAO_DA_SESSAO_SEGUNDOS = 7 * 24 * 60 * 60

export interface SessaoEntity {
  id: string
  usuarioId: number
  expiraEm: Date
}

/** A sessão que o token aponta, com o dono dela. */
export type ChaveDaSessao = Pick<SessaoEntity, 'id' | 'usuarioId'>
