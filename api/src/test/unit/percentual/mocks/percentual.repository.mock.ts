import { PercentualEntity } from '@domains/percentual/entity'
import type { DaCasa, IPercentualRepository } from '@domains/percentual/interfaces'

/** Repository em memória, com a mesma regra de herança entre os meses. */
export class PercentualRepositoryMock implements IPercentualRepository {
  private gravados = new Map<number, Map<string, number>>()

  private daCasa({ casaId }: DaCasa) {
    const meses = this.gravados.get(casaId) ?? new Map<string, number>()
    this.gravados.set(casaId, meses)
    return meses
  }

  /** Só o que foi gravado, para os testes conferirem. */
  meses(casaId: number) {
    return Object.fromEntries(this.daCasa({ casaId }))
  }

  async doMes(usuario: DaCasa, mes: string) {
    const meses = this.daCasa(usuario)
    const anterior = [...meses.keys()]
      .filter((gravado) => gravado <= mes)
      .sort()
      .at(-1)
    return anterior ? meses.get(anterior)! : PercentualEntity.INICIAL
  }

  async fixar(usuario: DaCasa, mes: string, percentualDono: number) {
    const meses = this.daCasa(usuario)
    if (!meses.has(mes)) meses.set(mes, percentualDono)
  }

  async definir(usuario: DaCasa, mes: string, percentualDono: number) {
    this.daCasa(usuario).set(mes, percentualDono)
  }
}
