import argon2 from 'argon2'
import { Router } from 'express'
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit'
import { z } from 'zod'
import type { Banco } from '../banco'
import { pessoaDoPapel } from '../pessoa'
import { COOKIE, criarSessao, opcoesDoCookie, type UsuarioLogado } from '../sessao'

const credenciais = z.object({
  email: z.string().trim().toLowerCase().max(191).pipe(z.email()),
  senha: z.string().min(1).max(200),
})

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

export function rotasDeLogin(
  banco: Banco,
  sessao: ReturnType<typeof criarSessao>,
  producao: boolean,
) {
  const rotas = Router()
  // Usado quando o e-mail não existe, para a resposta levar o mesmo tempo
  const hashFalso = argon2.hash('senha-que-nao-existe')

  const porIp = limite({ limit: 20, identifier: 'ip' })
  const porEmail = limite({
    limit: 5,
    identifier: 'email',
    requestPropertyName: 'limitePorEmail',
    keyGenerator: (req) =>
      `${ipKeyGenerator(req.ip ?? '')}:${String(req.body?.email).trim().toLowerCase()}`,
  })

  rotas.post('/login', porEmail, porIp, async (req, res) => {
    const lido = credenciais.safeParse(req.body)
    if (!lido.success) {
      res.status(400).json({ erro: 'Informe e-mail e senha' })
      return
    }

    const usuario = await banco.usuario.findUnique({ where: { email: lido.data.email } })
    const confere = await argon2.verify(usuario?.senhaHash ?? (await hashFalso), lido.data.senha)
    if (!usuario || !confere) {
      res.status(401).json({ erro: 'E-mail ou senha incorretos' })
      return
    }

    const { token, opcoes } = await sessao.cookie(usuario.id)
    res.cookie(COOKIE, token, opcoes).json(publico(usuario))
  })

  rotas.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, opcoesDoCookie(producao)).status(204).end()
  })

  rotas.get('/eu', sessao.exigirLogin(banco), (_req, res) => {
    res.json(publico(res.locals.usuario as UsuarioLogado))
  })

  return rotas
}

function publico({ nome, email, papel }: Pick<UsuarioLogado, 'nome' | 'email' | 'papel'>) {
  return { nome, email, pessoa: pessoaDoPapel(papel) }
}
