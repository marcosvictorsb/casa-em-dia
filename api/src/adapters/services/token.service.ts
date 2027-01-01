// O token (JWT) e o cookie que o leva. As sessões no banco ficam em sessao.ts.
import type { CookieOptions, Request } from 'express'
import { SignJWT, jwtVerify } from 'jose'

export const COOKIE = 'sessao'

export function opcoesDoCookie(producao: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure: producao, path: '/api' }
}

export function criarTokens(segredoJwt: string) {
  const chave = new TextEncoder().encode(segredoJwt)

  return {
    /** Os instantes são em segundos, como no JWT. */
    assinar(id: string, usuarioId: number, emitido: number, expira: number) {
      return new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(usuarioId))
        .setJti(id)
        .setIssuedAt(emitido)
        .setExpirationTime(expira)
        .sign(chave)
    },

    /** Devolve a sessão e o dono dela, só se a assinatura e a validade conferem. */
    async ler(req: Request) {
      const token: unknown = req.cookies?.[COOKIE]
      if (typeof token !== 'string') return null
      try {
        const { payload } = await jwtVerify(token, chave, {
          algorithms: ['HS256'],
          requiredClaims: ['sub', 'exp', 'jti'],
        })
        const usuarioId = Number(payload.sub)
        if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) return null
        return typeof payload.jti === 'string' && payload.jti
          ? { id: payload.jti, usuarioId }
          : null
      } catch {
        return null
      }
    },
  }
}

export type Tokens = ReturnType<typeof criarTokens>
