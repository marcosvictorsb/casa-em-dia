import type { UsuarioLogado } from '@shared/usuario'

/** A casa sempre vem do usuário do token, nunca de um id enviado pela tela. */
export type DaCasa = Pick<UsuarioLogado, 'casaId'>

export interface IPercentualRepository {
  doMes(usuario: DaCasa, mes: string): Promise<number>
  fixar(usuario: DaCasa, mes: string, percentualDono: number): Promise<void>
  definir(usuario: DaCasa, mes: string, percentualDono: number): Promise<void>
}
