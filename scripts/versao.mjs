// Regras de versão (arquivo VERSAO) e do CHANGELOG.md. Usadas pelo publicar.mjs.

const TIPO = /^(\w+)(?:\([^)]*\))?!?:\s*/

const tipoDe = (assunto) => TIPO.exec(assunto)?.[1] ?? ''
const semTipo = (assunto) => assunto.replace(TIPO, '')

// Alguma novidade (feat) sobe o número do meio; só ajustes, o último.
// O primeiro só sobe quando pedido.
export function proximaVersao(atual, assuntos, maior = false) {
  const partes = /^(\d+)\.(\d+)\.(\d+)$/.exec(atual)
  if (!partes) throw new Error(`versão inválida: "${atual}"`)
  const [x, y, z] = partes.slice(1).map(Number)
  if (maior) return `${x + 1}.0.0`
  if (assuntos.some((a) => tipoDe(a) === 'feat')) return `${x}.${y + 1}.0`
  return `${x}.${y}.${z + 1}`
}

export function entradaDoChangelog(versao, data, assuntos) {
  const grupo = (titulo, itens) =>
    itens.length ? `\n### ${titulo}\n\n${itens.map((a) => `- ${semTipo(a)}`).join('\n')}\n` : ''
  return (
    `## ${versao} (${data})\n` +
    grupo('Novidades', assuntos.filter((a) => tipoDe(a) === 'feat')) +
    grupo('Ajustes', assuntos.filter((a) => !['feat', 'chore', 'docs', 'test'].includes(tipoDe(a))))
  )
}

// A versão mais nova fica em cima
export function incluirNoChangelog(texto, entrada) {
  const i = texto.search(/^## /m)
  if (i < 0) return `${texto.trimEnd()}\n\n${entrada}`
  return `${texto.slice(0, i)}${entrada}\n${texto.slice(i)}`
}
