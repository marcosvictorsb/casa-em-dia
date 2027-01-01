import type { PessoaEntity } from '@domains/leitura/entity'
import type { DaCasa, IPessoaRepository } from '@domains/leitura/interfaces'

/** Repository em memória, separado por casa. */
export class PessoaRepositoryMock implements IPessoaRepository {
  private casas = new Map<number, PessoaEntity[]>()

  cadastrar(casaId: number, ...pessoas: PessoaEntity[]) {
    this.casas.set(casaId, pessoas)
  }

  async daCasa({ casaId }: DaCasa) {
    return this.casas.get(casaId) ?? []
  }
}
