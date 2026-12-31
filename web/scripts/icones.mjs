// Gera os ícones do atalho na tela inicial a partir da marca do app (public/favicon.svg).
// Uso, só quando a marca mudar: node web/scripts/icones.mjs
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const publica = fileURLToPath(new URL('../public/', import.meta.url))
const marca = await readFile(`${publica}favicon.svg`, 'utf8')
const fundo = /<rect[^>]*fill="(#[0-9a-f]+)"/i.exec(marca)[1]
// O iPhone e o Android recortam o ícone: o fundo precisa ir até as bordas
const cheia = marca.replace(' rx="11"', '')

const ICONES = [
  { arquivo: 'icone-192.png', lado: 192, svg: marca },
  { arquivo: 'icone-512.png', lado: 512, svg: marca },
  { arquivo: 'icone-180.png', lado: 180, svg: cheia },
  // A casa fica dentro da área segura, o círculo central de 80%
  { arquivo: 'icone-maskable-512.png', lado: 512, svg: cheia },
]

const navegador = await chromium.launch()
try {
  const pagina = await navegador.newPage()
  for (const { arquivo, lado, svg } of ICONES) {
    await pagina.setViewportSize({ width: lado, height: lado })
    await pagina.setContent(
      `<style>body{margin:0}svg:not(svg svg){display:block;width:${lado}px;height:${lado}px}</style>${svg}`,
    )
    await pagina.screenshot({ path: publica + arquivo, omitBackground: true })
    console.log(`${publica}${arquivo} (fundo ${fundo})`)
  }
} finally {
  await navegador.close()
}
