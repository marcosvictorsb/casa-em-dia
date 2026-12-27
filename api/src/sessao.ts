import type { CookieOptions, Request, RequestHandler } from 'express'
import { SignJWT, jwtVerify } from 'jose'
import type { Banco } from './banco'
import type { Papel } from './gerado/prisma/client'

export const COOKIE = 'sessao'
const DURACAO_SEGUNDOS = 7 * 24 * 60 * 60

/** Sempre lido do banco a partir do token. Nunca vem do corpo ou da URL. */
export interface UsuarioLogado {
  id: number
  casaId: number
  papel: Papel
  nome: string
  email: string
}

export function opcoesDoCookie(producao: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure: producao, path: '/api' }
}

export function criarSessao(segredoJwt: string, producao: boolean) {
  const chave = new TextEncoder().encode(segredoJwt)

  return {
    async cookie(usuarioId: number) {
      const token = await new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(usuarioId))
        .setIssuedAt()
        .setExpirationTime(`${DURACAO_SEGUNDOS}s`)
        .sign(chave)
      const opcoes = { ...opcoesDoCookie(producao), maxAge: DURACAO_SEGUNDOS * 1000 }
      return { token, opcoes }
    },

    exigirLogin(banco: Banco): RequestHandler {
      return async (req, res, next) => {
        const id = await idDoToken(req, chave)
        const usuario = id
          ? await banco.usuario.findUnique({
              where: { id },
              select: { id: true, casaId: true, papel: true, nome: true, email: true },
            })
          : null
        if (!usuario) {
          res.status(401).json({ erro: 'Faça login para continuar' })
          return
        }
        res.locals.usuario = usuario satisfies UsuarioLogado
        next()
      }
    },
  }
}

async function idDoToken(req: Request, chave: Uint8Array): Promise<number | null> {
  const token: unknown = req.cookies?.[COOKIE]
  if (typeof token !== 'string') return null
  try {
    const { payload } = await jwtVerify(token, chave, {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp'],
    })
    const id = Number(payload.sub)
    return Number.isSafeInteger(id) && id > 0 ? id : null
  } catch {
    return null
  }
}
