import '@configs/env'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { criarPrisma, type Banco } from '@infra/database/banco'

/**
 * Banco só de teste, com as migrações aplicadas. Os testes apagam tudo, por isso
 * só aceita nome terminado em _teste. Os arquivos que o usam rodam um por vez.
 */
export function prepararBancoDeTeste(): Banco {
  const url = process.env.DATABASE_URL_TESTE ?? ''
  if (!url || !new URL(url).pathname.endsWith('_teste')) {
    throw new Error('Defina DATABASE_URL_TESTE no .env apontando para um banco *_teste')
  }

  const raizDaApi = fileURLToPath(new URL('../../..', import.meta.url))
  const prisma = fileURLToPath(new URL('../../../../node_modules/.bin/prisma', import.meta.url))
  execFileSync(prisma, ['migrate', 'deploy'], {
    cwd: raizDaApi,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })
  return criarPrisma(url)
}

export async function esvaziar(banco: Banco) {
  await banco.pagamentoAcerto.deleteMany()
  await banco.lancamento.deleteMany()
  await banco.contaFixaMes.deleteMany()
  await banco.contaFixa.deleteMany()
  await banco.reserva.deleteMany()
  await banco.renda.deleteMany()
  await banco.percentual.deleteMany()
  await banco.usuario.deleteMany()
  await banco.casa.deleteMany()
}
