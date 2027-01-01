import { idDaUrl } from '@shared/id'

/** Dinheiro separado no mês. Privado: só o próprio usuário vê. */
export class ReservaEntity {
  static readonly idDe = idDaUrl
}

export interface DadosDaReserva {
  mes: string
  descricao: string
  valorCentavos: number
}

export interface Reserva extends DadosDaReserva {
  id: number
}
