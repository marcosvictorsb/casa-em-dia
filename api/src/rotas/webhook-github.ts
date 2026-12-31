// Aviso de push do GitHub. A API não atualiza nada: só deixa um arquivo numa
// pasta compartilhada, e quem publica é o scripts/atualizar.sh, no servidor.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import express, { Router, type RequestHandler } from 'express'
import { z } from 'zod'

const CABECALHO = 'x-hub-signature-256'

const corpoDoPush = z.object({ ref: z.string(), deleted: z.boolean().optional() })

export function rotasDoWebhookGithub(segredo: string, pastaAvisos: string) {
  const rotas = Router()

  // Sem assinatura, o corpo nem é lido
  const exigirAssinatura: RequestHandler = (req, res, next) => {
    if (req.get(CABECALHO)) return next()
    res.status(401).json({ erro: 'Assinatura inválida' })
  }

  rotas.post(
    '/webhooks/github',
    exigirAssinatura,
    // A assinatura é sobre os bytes recebidos, por isso o corpo não é convertido
    express.raw({ type: 'application/json', limit: '5mb', inflate: false }),
    async (req, res) => {
      // Outro content type (ou corpo vazio) não é lido pelo express.raw
      if (!Buffer.isBuffer(req.body)) {
        res.status(415).json({ erro: 'Envie o corpo como application/json' })
        return
      }
      if (!assinaturaConfere(segredo, req.body, req.get(CABECALHO) ?? '')) {
        res.status(401).json({ erro: 'Assinatura inválida' })
        return
      }

      const corpo = lerJson(req.body)
      if (corpo === undefined) {
        res.status(400).json({ erro: 'JSON inválido' })
        return
      }

      const evento = req.get('x-github-event')
      if (evento === 'ping') {
        res.json({ status: 'ok' })
        return
      }
      const push = corpoDoPush.safeParse(corpo)
      const publicar =
        evento === 'push' &&
        push.success &&
        push.data.ref === 'refs/heads/main' &&
        !push.data.deleted
      if (!publicar) {
        res.status(204).end()
        return
      }

      // Nome fixo e sem conteúdo: nada do que chegou é usado pelo servidor
      await writeFile(join(pastaAvisos, 'push'), '')
      res.status(202).json({ status: 'atualização pedida' })
    },
  )

  return rotas
}

function assinaturaConfere(segredo: string, corpo: Buffer, recebida: string): boolean {
  const esperada = Buffer.from(`sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`)
  const enviada = Buffer.from(recebida)
  // timingSafeEqual lança erro quando os tamanhos são diferentes
  return enviada.length === esperada.length && timingSafeEqual(enviada, esperada)
}

function lerJson(corpo: Buffer): unknown {
  try {
    return JSON.parse(corpo.toString('utf8'))
  } catch {
    return undefined
  }
}
