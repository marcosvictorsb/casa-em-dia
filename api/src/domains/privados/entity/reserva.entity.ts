import { MAXIMO } from '@shared/limites'

/** Dinheiro separado no mês. Privado: só o próprio usuário vê. */
export class ReservaEntity {
  /** Id como chegou na URL, ou nulo se não pode existir no banco. */
  static idDe(texto: unknown): number | null {
    const id = Number(texto)
    return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : null
  }
}

export interface DadosDaReserva {
  mes: string
  descricao: string
  valorCentavos: number
}

export interface Reserva extends DadosDaReserva {
  id: number
}
