import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// O .env fica na raiz do projeto. O caminho vale para src/ e para dist/.
const arquivo = fileURLToPath(new URL('../../.env', import.meta.url))

// Variáveis já definidas no ambiente têm prioridade
if (existsSync(arquivo)) process.loadEnvFile(arquivo)
