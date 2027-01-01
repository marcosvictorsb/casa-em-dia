import { existsSync } from 'node:fs'
import { join, sep } from 'node:path'
import express, { Router, type RequestHandler } from 'express'

const CABECALHOS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  // O navegador só obedece quando o pedido chega por HTTPS
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  // "no-referrer" faria alguns pedidos saírem com Origin "null"
  'Referrer-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export const cabecalhosDeSeguranca: RequestHandler = (_req, res, next) => {
  res.set(CABECALHOS)
  next()
}

/** Telas compiladas. Qualquer endereço fora de /api cai no index.html (rotas do Vue). */
export function servirTelas(pasta: string) {
  if (!existsSync(join(pasta, 'index.html'))) {
    throw new Error('Telas não compiladas. Rode `npm run build`.')
  }
  const rotas = Router()
  // Os arquivos de assets/ têm o conteúdo no nome e podem ficar em cache
  const assets = join(pasta, 'assets') + sep
  const estaticos = express.static(pasta, {
    index: false,
    redirect: false,
    setHeaders: (res, arquivo) => {
      res.set(
        'Cache-Control',
        arquivo.startsWith(assets) ? 'public, max-age=31536000, immutable' : 'no-cache',
      )
    },
  })

  rotas.use((req, _res, next) => {
    if (/^\/api(\/|$)/i.test(req.path)) return next('router')
    next()
  })
  rotas.use(estaticos)
  rotas.use((req, res, next) => {
    const pagina =
      (req.method === 'GET' || req.method === 'HEAD') &&
      // Um arquivo que não existe é 404, e não a página
      !req.path.startsWith('/assets/') &&
      req.accepts('html')
    if (!pagina) return next()
    res.sendFile('index.html', { root: pasta, headers: { 'Cache-Control': 'no-cache' } })
  })
  return rotas
}
