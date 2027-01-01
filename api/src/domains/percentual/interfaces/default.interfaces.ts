import type { DaCasa } from '@shared/usuario'

export type { DaCasa }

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
