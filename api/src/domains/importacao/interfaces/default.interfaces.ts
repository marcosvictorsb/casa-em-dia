import type { ItemAGravar, LancamentoDoHistorico } from '@domains/importacao/entity'
import type { LancamentoParcelado } from '@domains/lancamentos/entity'
import type { Divisao } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'

export interface ItemImportado {
  chave: string
  item: ItemAGravar
  divisao: Divisao
}

// O usuário do token é sempre o primeiro parâmetro, obrigatório
export interface IImportacaoRepository {
  /** Das chaves, só as que a própria pessoa já importou. */
  chavesImportadas(usuario: UsuarioLogado, chaves: string[]): Promise<Set<string>>
  /** As parcelas gravadas que a própria pessoa paga. */
  parcelados(usuario: UsuarioLogado): Promise<LancamentoParcelado[]>
  historico(usuario: UsuarioLogado): Promise<LancamentoDoHistorico[]>
  gravar(usuario: UsuarioLogado, mes: string, itens: ItemImportado[]): Promise<void>
}
