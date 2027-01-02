import type {
  ContaAPrever,
  DadosDoLancamento,
  Lancamento,
  LancamentoParcelado,
} from '@domains/lancamentos/entity'
import type { Pessoa } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'

// O usuário do token é sempre o primeiro parâmetro, obrigatório
export interface ILancamentoRepository {
  visiveisDoMes(usuario: UsuarioLogado, mes: string): Promise<Lancamento[]>
  contasAPrever(
    usuario: UsuarioLogado,
    mes: string,
    percentualDono: number,
  ): Promise<ContaAPrever[]>
  /**
   * Todas as parcelas gravadas da casa, inclusive as que a pessoa não vê. Só
   * para calcular a previsão: filtre o resultado antes de responder.
   */
  parceladosDaCasa(usuario: UsuarioLogado): Promise<LancamentoParcelado[]>
  /** Nulo se não existe ou a pessoa não vê. */
  buscarVisivel(
    usuario: UsuarioLogado,
    id: number,
  ): Promise<{ pagoPorId: number; mes: string; contaFixaId: number | null } | null>
  /** Como a de cima, travando a linha. Só dentro de transação. */
  travarVisivel(
    usuario: UsuarioLogado,
    id: number,
  ): Promise<Pick<
    Lancamento,
    'pagoPorId' | 'contaFixaId' | 'chaveImportacao' | 'valorCentavos' | 'mes'
  > | null>
  vincularContaFixa(usuario: UsuarioLogado, id: number, contaFixaId: number): Promise<void>
  /** Dos ids, só os que a pessoa vê. */
  visiveisPorIds(usuario: UsuarioLogado, ids: number[]): Promise<{ pagoPorId: number }[]>
  buscar(usuario: UsuarioLogado, id: number): Promise<Lancamento>
  /** Id do usuário da casa que corresponde à pessoa. */
  idDoPagador(usuario: UsuarioLogado, pagador: Pessoa): Promise<number>
  criar(usuario: UsuarioLogado, dados: DadosDoLancamento): Promise<Lancamento>
  /** Falso se não foi o usuário que pagou. Não mexe na chave de importação. */
  atualizarDoPagador(
    usuario: UsuarioLogado,
    id: number,
    dados: DadosDoLancamento,
  ): Promise<boolean>
  /** Falso se não foi o usuário que pagou. */
  excluirDoPagador(usuario: UsuarioLogado, id: number): Promise<boolean>
  excluirVariosDoPagador(usuario: UsuarioLogado, ids: number[]): Promise<number>
}
