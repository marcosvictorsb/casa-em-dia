import type { DadosDaReserva, RendaEntity, Reserva } from '@domains/privados/entity'
import type { UsuarioLogado } from '@shared/usuario'

// Dados privados: o usuário do token é sempre o primeiro parâmetro, obrigatório

export interface IRendaRepository {
  doMes(usuario: UsuarioLogado, mes: string): Promise<RendaEntity[]>
  /** O salário informado mais recente até o mês, ou nulo. */
  ultimaAte(usuario: UsuarioLogado, mes: string): Promise<RendaEntity | null>
  /** Cria ou substitui o salário do mês. */
  salvar(usuario: UsuarioLogado, mes: string, valorCentavos: number): Promise<RendaEntity>
  /** Falso se a pessoa não tem salário no mês. */
  excluir(usuario: UsuarioLogado, mes: string): Promise<boolean>
}

export interface IReservaRepository {
  doMes(usuario: UsuarioLogado, mes: string): Promise<Reserva[]>
  criar(usuario: UsuarioLogado, dados: DadosDaReserva): Promise<Reserva>
  /** Falso se a reserva não existe ou é de outra pessoa. */
  atualizar(usuario: UsuarioLogado, id: number, dados: DadosDaReserva): Promise<boolean>
  /** Falso se a reserva não existe ou é de outra pessoa. */
  excluir(usuario: UsuarioLogado, id: number): Promise<boolean>
}
