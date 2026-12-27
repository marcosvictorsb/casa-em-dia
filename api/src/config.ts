import { z } from 'zod'

const esquema = z.object({
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().min(1).optional(),
  API_PORT: z.coerce.number().int().positive().default(3333),
  NODE_ENV: z.string().optional(),
})

export function lerConfig(ambiente: NodeJS.ProcessEnv) {
  const lido = esquema.safeParse(ambiente)
  if (!lido.success) {
    // Só os nomes: os valores são segredos e não vão para o log
    const nomes = lido.error.issues.map((problema) => problema.path.join('.'))
    throw new Error(`Variáveis ausentes ou inválidas no .env: ${nomes.join(', ')}`)
  }

  const { DATABASE_URL, JWT_SECRET, APP_ORIGIN, API_PORT, NODE_ENV } = lido.data
  const producao = NODE_ENV === 'production'
  if (producao && !APP_ORIGIN) throw new Error('Defina APP_ORIGIN no .env')

  const origens = (APP_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origem) => new URL(origem.trim()).origin)

  return { urlBanco: DATABASE_URL, segredoJwt: JWT_SECRET, origens, porta: API_PORT, producao }
}
