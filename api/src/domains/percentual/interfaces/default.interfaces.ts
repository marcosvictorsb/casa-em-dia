import type { UsuarioLogado } from '@shared/usuario'

/** A casa sempre vem do usuário do token, nunca de um id enviado pela tela. */
export type DaCasa = Pick<UsuarioLogado, 'casaId'>

export interface IPercentualRepository {
  doMes(usuario: DaCasa, mes: string): Promise<number>
  fixar(usuario: DaCasa, mes: string, percentualDono: number): Promise<void>
  definir(usuario: DaCasa, mes: string, percentualDono: number): Promise<void>
}

/** Só com a conexão normal, fora de transação. */
export interface IPercentualRepositoryForaDeTransacao extends IPercentualRepository {
  /** `fixar` que, com pedidos ao mesmo tempo, repete o que o banco desfizer. */
  fixarComRepeticao(usuario: DaCasa, mes: string, percentualDono: number): Promise<void>
}
