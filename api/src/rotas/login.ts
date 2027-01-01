import argon2 from 'argon2'
import { Router, type RequestHandler } from 'express'
import {
  ipKeyGenerator,
  rateLimit,
  type AugmentedRequest,
  type Options,
} from 'express-rate-limit'
import { z } from 'zod'
import type { Banco } from '@infra/database/banco'
import { repetirEmDeadlock } from '@infra/database/deadlock'
import { pessoaDoPapel } from '@shared/pessoa'
import { COOKIE, opcoesDoCookie } from '@adapters/services/token.service'
import type { criarSessao } from '../sessao'
import type { UsuarioLogado } from '@shared/usuario'
import { senhaNova } from '../usuarios'

const credenciais = z.object({
  email: z.string().trim().toLowerCase().max(191).pipe(z.email()),
  senha: z.string().min(1).max(200),
})

const trocaDeSenha = z.object({
  senhaAtual: z.string().min(1).max(200),
  novaSenha: senhaNova,
})

// Antes do limite: senha nova inválida não gasta tentativa
const validarTroca: RequestHandler = (req, res, next) => {
  const lido = trocaDeSenha.safeParse(req.body)
  if (!lido.success) {
    res.status(400).json({ erro: 'A nova senha precisa ter de 10 a 200 caracteres' })
    return
  }
  res.locals.troca = lido.data
  next()
}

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

  // Por sessão: quem tem um cookie roubado não bloqueia a troca feita pela própria pessoa
  const porSessao = limite({
    limit: 5,
    identifier: 'senha',
    keyGenerator: (_req, res) => res.locals.sessaoId as string,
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

    const { id, token, opcoes } = await repetirEmDeadlock(() => sessao.abrir(banco, usuario.id))
    // A senha pode ter sido trocada enquanto a antiga era conferida
    const atual = await banco.usuario.findUnique({ where: { id: usuario.id } })
    if (atual?.senhaHash !== usuario.senhaHash) {
      await banco.sessao.deleteMany({ where: { id } })
      res.status(401).json({ erro: 'E-mail ou senha incorretos' })
      return
    }
    // O cookie anterior vai ser substituído: a sessão dele não fica para trás
    await sessao.encerrar(banco, req)
    res.cookie(COOKIE, token, opcoes).json(publico(usuario))
  })

  rotas.post('/logout', async (req, res) => {
    await sessao.encerrar(banco, req)
    res.clearCookie(COOKIE, opcoesDoCookie(producao)).status(204).end()
  })

  const exigirLogin = sessao.exigirLogin(banco)
  rotas.post('/senha', exigirLogin, validarTroca, porSessao, async (req, res) => {
    const { senhaAtual, novaSenha } = res.locals.troca as z.infer<typeof trocaDeSenha>
    // O id vem do token. Um id no corpo é ignorado.
    const { id } = res.locals.usuario as UsuarioLogado
    const { senhaHash } = await banco.usuario.findUniqueOrThrow({ where: { id } })

    // 400, e não 401: a tela trata 401 como sessão encerrada
    const recusar = async () => {
      if ((req as unknown as AugmentedRequest).rateLimit!.remaining > 0) {
        res.status(400).json({ erro: 'Senha atual incorreta' })
        return
      }
      // Última tentativa: aqui a sessão é mesmo encerrada
      await sessao.encerrar(banco, req)
      res
        .clearCookie(COOKIE, opcoesDoCookie(producao))
        .status(401)
        .json({ erro: 'Muitas tentativas. Entre novamente.' })
    }
    if (!(await argon2.verify(senhaHash, senhaAtual))) return recusar()

    const novoHash = await argon2.hash(novaSenha)
    const nova = await repetirEmDeadlock(() =>
      banco.$transaction(async (tx) => {
        // Só troca se ninguém trocou desde a conferência
        const { count } = await tx.usuario.updateMany({
          where: { id, senhaHash },
          data: { senhaHash: novoHash },
        })
        if (count === 0) return null
        await tx.sessao.deleteMany({ where: { usuarioId: id } })
        return sessao.abrir(tx, id)
      }),
    )
    if (!nova) return recusar()
    res.cookie(COOKIE, nova.token, nova.opcoes).status(204).end()
  })

  rotas.get('/eu', sessao.exigirLogin(banco), (_req, res) => {
    res.json(publico(res.locals.usuario as UsuarioLogado))
  })

  return rotas
}

function publico({ nome, email, papel }: Pick<UsuarioLogado, 'nome' | 'email' | 'papel'>) {
  return { nome, email, pessoa: pessoaDoPapel(papel) }
}
