import type { IGerarLancamentosDoMes } from '@domains/contas-fixas/interfaces'
import type { DadosDoPagamento, LancamentoDoMes, Pagamento } from '@domains/resumo/entity'
import type { ILancamentosDoMes, IPagamentoRepository } from '@domains/resumo/interfaces'
import type { UsuarioLogado } from '@shared/usuario'
import { dono, outra } from '../../../apoio/usuarios.mock'

type Gravado = Pagamento & { casaId: number; mes: string }

/** Repository em memória, com a mesma regra de quem pode apagar. */
export class PagamentoRepositoryMock implements IPagamentoRepository {
  gravados: Gravado[] = []
  private proximo = 1

  async doMes({ casaId }: UsuarioLogado, mes: string) {
    return this.gravados
      .filter((pagamento) => pagamento.casaId === casaId && pagamento.mes === mes)
      .map(({ id, deId, de, valorCentavos, pagoEm }) => ({ id, deId, de, valorCentavos, pagoEm }))
  }

  async registrarRecebido(usuario: UsuarioLogado, dados: DadosDoPagamento) {
    const pagante = usuario.id === dono.id ? outra : dono
    const id = this.proximo++
    this.gravados.push({
      id,
      casaId: usuario.casaId,
      deId: pagante.id,
      de: { papel: pagante.papel },
      ...dados,
    })
    return id
  }

  async buscarDaCasa({ casaId }: UsuarioLogado, id: number) {
    const achado = this.gravados.find((p) => p.id === id && p.casaId === casaId)
    return achado ? { deId: achado.deId } : null
  }

  async excluirRecebido(usuario: UsuarioLogado, id: number) {
    const antes = this.gravados.length
    this.gravados = this.gravados.filter(
      (p) => p.id !== id || p.casaId !== usuario.casaId || p.deId === usuario.id,
    )
    return this.gravados.length < antes
  }
}

/** Devolve a mesma lista para os dois: a visibilidade é testada no banco. */
export class LancamentosDoMesMock implements ILancamentosDoMes {
  lista: LancamentoDoMes[] = []

  async doMes() {
    return this.lista
  }
}

export class GeracaoMock implements IGerarLancamentosDoMes {
  chamadas: { casaId: number; mesAtual: string }[] = []

  async execute({ casaId, mesAtual }: { casaId: number; mesAtual: string }) {
    this.chamadas.push({ casaId, mesAtual })
  }
}

/** Um gasto de R$ 10,00 pago pelo dono. Com 70%, a outra pessoa deve R$ 3,00. */
export const gasto = (mudancas: Partial<LancamentoDoMes> = {}): LancamentoDoMes => ({
  id: 1,
  data: new Date('2026-12-10'),
  descricao: 'Mercado fictício',
  categoria: 'Supermercado',
  contaFixaId: null,
  valorCentavos: 1000,
  pagoPor: { papel: 'DONO' },
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  previsto: false,
  ...mudancas,
})
