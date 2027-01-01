import { MAXIMO } from '@shared/limites'
import { pessoaDoPapel } from '@shared/pessoa'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../../gerado/prisma/client'

/** Pagamento do acerto como está gravado. */
export interface Pagamento {
  id: number
  /** Quem passou o dinheiro. */
  deId: number
  de: { papel: Papel }
  valorCentavos: number
  pagoEm: Date
}

export interface DadosDoPagamento {
  mes: string
  valorCentavos: number
  pagoEm: Date
}

export class PagamentoEntity {
  /** Id como chegou na URL, ou nulo se não pode existir no banco. */
  static idDe(texto: unknown): number | null {
    const id = Number(texto)
    return Number.isInteger(id) && id > 0 && id <= MAXIMO ? id : null
  }

  static paraResposta(pagamento: Pagamento, usuario: UsuarioLogado) {
    return {
      id: pagamento.id,
      de: pessoaDoPapel(pagamento.de.papel),
      valor: pagamento.valorCentavos,
      data: pagamento.pagoEm.toISOString().slice(0, 10),
      // Só quem recebe registra, então quem registrou é quem não passou o dinheiro
      podeDesfazer: pagamento.deId !== usuario.id,
    }
  }
}
