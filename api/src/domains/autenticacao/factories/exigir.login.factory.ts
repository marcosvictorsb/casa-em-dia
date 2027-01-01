import { SessaoRepository } from '@domains/autenticacao/repository'
import type { Tokens } from '@adapters/services/token.service'
import type { Banco } from '@infra/database/banco'
import { exigirLogin } from '@middlewares/login'

/** O middleware de login que as rotas de todos os domínios usam. */
export function makeExigirLogin(banco: Banco, tokens: Tokens) {
  return exigirLogin(new SessaoRepository(banco), tokens)
}
