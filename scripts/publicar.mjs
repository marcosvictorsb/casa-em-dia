// Sobe a versão e envia a main ao GitHub, o que publica no servidor.
//   npm run publicar               calcula a versão pelos commits
//   npm run publicar -- --maior    sobe o primeiro número (mudança grande)
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { entradaDoChangelog, incluirNoChangelog, proximaVersao } from './versao.mjs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

function parar(motivo) {
  console.error(`Nada foi publicado: ${motivo}`)
  process.exit(1)
}

const opcoes = process.argv.slice(2)
if (opcoes.some((o) => o !== '--maior')) parar('uso: npm run publicar [-- --maior]')

process.chdir(git('rev-parse', '--show-toplevel'))
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') parar('a pasta não está na branch main.')
if (git('status', '--porcelain', '--untracked-files=all')) parar('há alterações sem commit.')
git('fetch', '--quiet', '--tags', 'origin', 'main')
if (git('rev-list', '--count', 'HEAD..origin/main') !== '0') {
  parar('o GitHub tem commits que faltam aqui. Rode git pull.')
}

// O que esta execução criar é desfeito se não chegar ao GitHub: assim a próxima
// calcula tudo de novo, já com o que tiver entrado nesse meio-tempo
let criouCommit = false
let criouTag = false
function marcar() {
  git('tag', '-a', `v${versao}`, '-m', `Versão ${versao}`)
  criouTag = true
}
function desfazer() {
  if (criouTag) git('tag', '-d', `v${versao}`)
  if (criouCommit) git('reset', '--quiet', '--keep', 'HEAD~1')
}

let versao = readFileSync('VERSAO', 'utf8').trim()
// Sem a tag, a versão do arquivo ainda não saiu (a 1.0.0, na primeira vez)
if (git('tag', '--list', `v${versao}`)) {
  const assuntos = git('log', '--no-merges', '--reverse', '--format=%s', `v${versao}..HEAD`)
    .split('\n')
    .filter((a) => a && !a.startsWith('chore: versão '))
  if (assuntos.length) {
    versao = proximaVersao(versao, assuntos, opcoes.includes('--maior'))
    const data = new Date().toLocaleDateString('pt-BR')
    try {
      writeFileSync('VERSAO', `${versao}\n`)
      writeFileSync(
        'CHANGELOG.md',
        incluirNoChangelog(readFileSync('CHANGELOG.md', 'utf8'), entradaDoChangelog(versao, data, assuntos)),
      )
      git('commit', '--quiet', '-m', `chore: versão ${versao}`, 'VERSAO', 'CHANGELOG.md')
      criouCommit = true
      marcar()
    } catch {
      // A pasta estava limpa: só há aqui o que acabou de ser escrito
      if (criouCommit) desfazer()
      else git('checkout', 'HEAD', '--', 'VERSAO', 'CHANGELOG.md')
      parar('não consegui criar o commit ou a tag da versão (erro acima).')
    }
  }
  // Sem commits novos, só reenvia o que um push anterior não levou
} else {
  marcar()
}

try {
  git('push', '--atomic', 'origin', 'main', `v${versao}`)
} catch {
  desfazer()
  parar('o push falhou (erro acima). Resolva e rode de novo.')
}
console.log(`Enviada a versão ${versao}. O servidor publica sozinho.`)
