import '@configs/env'
import { criarPrisma } from '@infra/database/banco'
import { criarCasaComUsuarios } from '@domains/autenticacao/factories/criar.casa.com.usuarios.factory'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('Defina DATABASE_URL no .env')
  process.exit(1)
}

const banco = criarPrisma(url)
try {
  await criarCasaComUsuarios(banco, process.env)
  console.log('Casa e dois usuários criados. Apague as senhas do .env.')
} catch (erro) {
  console.error(erro instanceof Error ? erro.message : erro)
  process.exitCode = 1
} finally {
  await banco.$disconnect()
}
