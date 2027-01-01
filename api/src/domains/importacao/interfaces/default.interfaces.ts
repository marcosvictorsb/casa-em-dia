import type { ItemLido, LancamentoDoHistorico } from '@domains/importacao/entity'
import type { Divisao } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'

export interface ItemImportado {
  chave: string
  item: ItemLido
  divisao: Divisao
}

// O usuário do token é sempre o primeiro parâmetro, obrigatório
export interface IImportacaoRepository {
  /** Das chaves, só as que a própria pessoa já importou. */
  chavesImportadas(usuario: UsuarioLogado, chaves: string[]): Promise<Set<string>>
  historico(usuario: UsuarioLogado): Promise<LancamentoDoHistorico[]>
  gravar(usuario: UsuarioLogado, mes: string, itens: ItemImportado[]): Promise<void>
}
