import type {
  ContaFixaComMeses,
  ContaFixaComPagador,
  DadosDaContaFixa,
} from '@domains/contas-fixas/entity'
import type { DaCasa } from '@domains/percentual/interfaces'
import type { Pessoa } from '@financeiro/dominio'
import type { UsuarioLogado } from '@shared/usuario'

/** Cadastro, em nome do usuário do token. */
export interface IContaFixaRepository {
  /** As que a pessoa pode ver, na ordem da tela. */
  visiveis(usuario: UsuarioLogado, percentualDono: number): Promise<ContaFixaComPagador[]>
  /** Nulo se não existe ou se a pessoa não pode ver. */
  buscarVisivel(
    usuario: UsuarioLogado,
    percentualDono: number,
    id: number,
  ): Promise<{ pagoPorId: number } | null>
  buscar(usuario: UsuarioLogado, id: number): Promise<ContaFixaComPagador>
  idDoPagador(usuario: UsuarioLogado, pagador: Pessoa): Promise<number>
  criar(usuario: UsuarioLogado, dados: DadosDaContaFixa): Promise<ContaFixaComPagador>
  /** Falso se a pessoa não é quem paga. */
  atualizarDoPagador(
    usuario: UsuarioLogado,
    id: number,
    dados: DadosDaContaFixa,
  ): Promise<boolean>
  desativarDoPagador(usuario: UsuarioLogado, id: number): Promise<void>
}

/** Geração e reativação. A casa vem sempre do usuário do token. */
export interface IGeracaoRepository {
  /** Contas ativas com início até o mês, ou só a de `contaId`. */
  ativasIniciadas(casa: DaCasa, mesAtual: string, contaId?: number): Promise<ContaFixaComMeses[]>
  /**
   * Trava a conta até o fim da transação. Geração e reativação da mesma conta
   * passam por aqui, uma de cada vez.
   */
  travar(casa: DaCasa, id: number): Promise<ContaFixaComMeses>
  /** Marca os meses como resolvidos: não serão mais gerados. */
  registrarMeses(casa: DaCasa, contaId: number, meses: string[]): Promise<void>
  criarLancamentos(casa: DaCasa, conta: ContaFixaComMeses, meses: string[]): Promise<void>
  ativar(casa: DaCasa, id: number): Promise<void>
}
