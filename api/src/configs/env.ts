import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// O .env fica na raiz do projeto, um nível acima de api/. A pasta da API é achada
// pelo package.json, porque este arquivo roda de src/configs/ e, compilado, de dist/.
// Não importa nada do projeto: o Dockerfile copia só este arquivo para o Prisma.
let pastaDaApi = dirname(fileURLToPath(import.meta.url))
while (!existsSync(join(pastaDaApi, 'package.json')) && pastaDaApi !== dirname(pastaDaApi)) {
  pastaDaApi = dirname(pastaDaApi)
}
const arquivo = join(pastaDaApi, '..', '.env')

// Variáveis já definidas no ambiente têm prioridade
if (existsSync(arquivo)) process.loadEnvFile(arquivo)
