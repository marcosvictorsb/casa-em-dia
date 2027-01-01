import type { PessoaEntity } from '@domains/leitura/entity'
import type { DaCasa } from '@shared/usuario'

export type { DaCasa }

export interface IPessoaRepository {
  daCasa(usuario: DaCasa): Promise<PessoaEntity[]>
}
