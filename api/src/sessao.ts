import { randomUUID } from 'node:crypto'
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
    /** Registra a sessão no banco e devolve o cookie com o token. */
    async abrir(banco: Pick<Banco, 'sessao'>, usuarioId: number) {
      const id = randomUUID()
      const agora = Math.floor(Date.now() / 1000)
      const expira = agora + DURACAO_SEGUNDOS

      // Aproveita o login para limpar as sessões vencidas da própria pessoa
      await banco.sessao.deleteMany({ where: { usuarioId, expiraEm: { lte: new Date() } } })
      await banco.sessao.create({ data: { id, usuarioId, expiraEm: new Date(expira * 1000) } })

      const token = await new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(usuarioId))
        .setJti(id)
        .setIssuedAt(agora)
        .setExpirationTime(expira)
        .sign(chave)
      const opcoes = { ...opcoesDoCookie(producao), maxAge: DURACAO_SEGUNDOS * 1000 }
      return { id, token, opcoes }
    },

    /** Invalida no servidor o token do pedido. Sem token válido, não há o que fazer. */
    async encerrar(banco: Banco, req: Request) {
      const dados = await lerToken(req, chave)
      if (!dados) return
      await banco.sessao.deleteMany({ where: dados })
    },

    exigirLogin(banco: Banco): RequestHandler {
      return async (req, res, next) => {
        const dados = await lerToken(req, chave)
        const sessao = dados
          ? await banco.sessao.findFirst({
              where: { ...dados, expiraEm: { gt: new Date() } },
              select: {
                usuario: {
                  select: { id: true, casaId: true, papel: true, nome: true, email: true },
                },
              },
            })
          : null
        if (!dados || !sessao) {
          res.status(401).json({ erro: 'Faça login para continuar' })
          return
        }
        res.locals.usuario = sessao.usuario satisfies UsuarioLogado
        res.locals.sessaoId = dados.id
        next()
      }
    },
  }
}

/** Devolve a sessão e o dono dela, só se a assinatura e a validade conferem. */
async function lerToken(req: Request, chave: Uint8Array) {
  const token: unknown = req.cookies?.[COOKIE]
  if (typeof token !== 'string') return null
  try {
    const { payload } = await jwtVerify(token, chave, {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp', 'jti'],
    })
    const usuarioId = Number(payload.sub)
    if (!Number.isSafeInteger(usuarioId) || usuarioId <= 0) return null
    return typeof payload.jti === 'string' && payload.jti ? { id: payload.jti, usuarioId } : null
  } catch {
    return null
  }
}
