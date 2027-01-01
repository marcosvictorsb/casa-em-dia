import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit'

/** Conta só as tentativas que falharam. Os contadores ficam em memória. */
function limite(opcoes: Partial<Options>) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { erro: 'Muitas tentativas. Aguarde alguns minutos.' },
    ...opcoes,
  })
}

/** Cada chamada cria contadores novos: um conjunto por app. */
export function criarLimitesDeTentativas() {
  const porIp = limite({ limit: 20, identifier: 'ip' })
  const porEmail = limite({
    limit: 5,
    identifier: 'email',
    requestPropertyName: 'limitePorEmail',
    keyGenerator: (req) =>
      `${ipKeyGenerator(req.ip ?? '')}:${String(req.body?.email).trim().toLowerCase()}`,
  })

  // Por sessão: quem tem um cookie roubado não bloqueia a troca feita pela própria pessoa
  const porSessao = limite({
    limit: 5,
    identifier: 'senha',
    keyGenerator: (_req, res) => res.locals.sessaoId as string,
  })

  return { porIp, porEmail, porSessao }
}
