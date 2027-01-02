import type {
  ContaDoMes,
  ItemAGravar,
  LancamentoDoHistorico,
} from '@domains/importacao/entity'
import type { LancamentoParcelado } from '@domains/lancamentos/entity'
import type { Divisao } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'

export interface ItemImportado {
  chave: string
  item: ItemAGravar
  divisao: Divisao
}

/** Item que paga uma conta fixa. A divisão já está ajustada ao valor dele. */
export interface ItemVinculado extends ItemImportado {
  conta: ContaDoMes
}

// O usuário do token é sempre o primeiro parâmetro, obrigatório
export interface IImportacaoRepository {
  /** Das chaves, só as que a própria pessoa já importou. */
  chavesImportadas(usuario: UsuarioLogado, chaves: string[]): Promise<Set<string>>
  /** As parcelas gravadas que a própria pessoa paga. */
  parcelados(usuario: UsuarioLogado): Promise<LancamentoParcelado[]>
  historico(usuario: UsuarioLogado): Promise<LancamentoDoHistorico[]>
  gravar(usuario: UsuarioLogado, mes: string, itens: ItemImportado[]): Promise<void>
  /** As contas fixas que a própria pessoa paga e que ainda não vieram em fatura no mês. */
  contasDoMes(usuario: UsuarioLogado, mes: string): Promise<ContaDoMes[]>
  /** Trava as contas e os lançamentos delas no mês. Usar dentro de transação. */
  travarContas(usuario: UsuarioLogado, mes: string, contaIds: number[]): Promise<void>
  /** Um lançamento só por conta: completa o do mês ou cria e registra o mês. */
  vincular(usuario: UsuarioLogado, mes: string, itens: ItemVinculado[]): Promise<void>
}
