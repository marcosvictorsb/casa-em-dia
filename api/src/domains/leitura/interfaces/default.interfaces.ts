import type { PessoaEntity } from '@domains/leitura/entity'
import type { UsuarioLogado } from '@shared/usuario'

/** A casa sempre vem do usuário do token, nunca de um id enviado pela tela. */
export type DaCasa = Pick<UsuarioLogado, 'casaId'>

export interface IPessoaRepository {
  daCasa(usuario: DaCasa): Promise<PessoaEntity[]>
}
