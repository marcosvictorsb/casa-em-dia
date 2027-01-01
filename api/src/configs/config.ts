import { z } from 'zod'

const esquema = z.object({
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().min(1).optional(),
  TRUST_PROXY: z.string().optional(),
  API_HOST: z.string().trim().optional(),
  API_PORT: z.coerce.number().int().positive().default(3333),
  // Vazio desliga o webhook
  GITHUB_WEBHOOK_SECRET: z.union([z.literal(''), z.string().min(32)]).optional(),
  PASTA_AVISOS: z.string().trim().optional(),
  NODE_ENV: z.string().optional(),
})

export function lerConfig(ambiente: NodeJS.ProcessEnv) {
  const lido = esquema.safeParse(ambiente)
  if (!lido.success) {
    // Só os nomes: os valores são segredos e não vão para o log
    const nomes = lido.error.issues.map((problema) => problema.path.join('.'))
    throw new Error(`Variáveis ausentes ou inválidas no .env: ${nomes.join(', ')}`)
  }

  const {
    DATABASE_URL,
    JWT_SECRET,
    APP_ORIGIN,
    TRUST_PROXY,
    API_HOST,
    API_PORT,
    GITHUB_WEBHOOK_SECRET,
    PASTA_AVISOS,
    NODE_ENV,
  } = lido.data
  const producao = NODE_ENV === 'production'
  if (producao && !APP_ORIGIN) throw new Error('Defina APP_ORIGIN no .env')

  const origens = (APP_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origem) => {
      const url = new URL(origem.trim())
      // Sem o esquema, "localhost:5173" seria aceito e viraria a origem "null"
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('APP_ORIGIN: use endereços que comecem com http:// ou https://')
      }
      return url.origin
    })

  const proxy = lerProxy(TRUST_PROXY?.trim() ?? '')

  return {
    urlBanco: DATABASE_URL,
    segredoJwt: JWT_SECRET,
    origens,
    proxy,
    porta: API_PORT,
    // Só a própria máquina. No container, 0.0.0.0, com a porta publicada em 127.0.0.1
    endereco: API_HOST || '127.0.0.1',
    segredoGithub: GITHUB_WEBHOOK_SECRET || undefined,
    pastaAvisos: PASTA_AVISOS || undefined,
    producao,
  }
}

/**
 * Valor do `trust proxy` do Express: número de proxies na frente da API, ou os
 * endereços deles. Vazio não confia em ninguém e ignora X-Forwarded-For.
 */
function lerProxy(valor: string): false | number | string {
  if (valor === '' || valor === 'false') return false
  // Confiar em qualquer um deixaria o visitante escolher o próprio endereço
  if (valor === 'true') {
    throw new Error('TRUST_PROXY: informe o número de proxies ou os endereços, não "true"')
  }
  if (/\/(0+|0\.0\.0\.0|::)\s*(,|$)/.test(valor)) {
    throw new Error('TRUST_PROXY: uma faixa /0 confiaria em qualquer endereço')
  }
  return /^\d+$/.test(valor) ? Number(valor) : valor
}
