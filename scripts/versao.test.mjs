import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { entradaDoChangelog, incluirNoChangelog, proximaVersao } from './versao.mjs'

describe('versão', () => {
  it('novidade sobe o número do meio', () => {
    expect(proximaVersao('1.4.2', ['fix: a', 'feat(web): b'])).toBe('1.5.0')
  })

  it('só ajustes sobem o último', () => {
    expect(proximaVersao('1.4.2', ['fix: a', 'docs: b', 'sem tipo'])).toBe('1.4.3')
  })

  it('o primeiro número só sobe quando pedido', () => {
    expect(proximaVersao('1.4.2', ['feat!: a'])).toBe('1.5.0')
    expect(proximaVersao('1.4.2', ['fix: a'], true)).toBe('2.0.0')
  })

  it('recusa versão mal escrita', () => {
    expect(() => proximaVersao('1.4', [])).toThrow('versão inválida')
  })

  it('a entrada nova vai para cima, separada por assunto', () => {
    const entrada = entradaDoChangelog('1.1.0', '02/01/2027', ['feat: tela', 'fix: botão'])
    expect(entrada).toContain('### Novidades\n\n- tela\n')
    expect(entrada).toContain('### Ajustes\n\n- botão\n')
    const texto = incluirNoChangelog('# Título\n\n## 1.0.0\n', entrada)
    expect(texto.indexOf('## 1.1.0')).toBeLessThan(texto.indexOf('## 1.0.0'))
    expect(texto.startsWith('# Título\n\n## 1.1.0')).toBe(true)
  })
})

describe('npm run publicar, num repositório de mentira', () => {
  let raiz, pasta, origem
  const git = (dir, ...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim()
  const publicar = (...args) =>
    execFileSync('node', ['scripts/publicar.mjs', ...args], { cwd: pasta, encoding: 'utf8', stdio: 'pipe' })
  const commit = (assunto) => git(pasta, 'commit', '--quiet', '--allow-empty', '-m', assunto)

  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), 'publicar-'))
    origem = join(raiz, 'origem.git')
    pasta = join(raiz, 'pasta')
    git(raiz, 'init', '--quiet', '--bare', '-b', 'main', origem)
    git(raiz, 'clone', '--quiet', origem, pasta)
    for (const [chave, valor] of [['user.name', 'Teste'], ['user.email', 'teste@exemplo.com'], ['commit.gpgsign', 'false'], ['tag.gpgsign', 'false']]) {
      git(pasta, 'config', chave, valor)
    }
    git(pasta, 'checkout', '--quiet', '-b', 'main')
    mkdirSync(join(pasta, 'scripts'))
    for (const nome of ['publicar.mjs', 'versao.mjs']) {
      copyFileSync(join(import.meta.dirname, nome), join(pasta, 'scripts', nome))
    }
    writeFileSync(join(pasta, 'VERSAO'), '1.0.0\n')
    writeFileSync(join(pasta, 'CHANGELOG.md'), '# Novidades\n\n## 1.0.0\n')
    git(pasta, 'add', '.')
    commit('feat: começo')
    git(pasta, 'push', '--quiet', 'origin', 'main')
  })

  afterEach(() => rmSync(raiz, { recursive: true, force: true }))

  it('lança a 1.0.0 e depois sobe a cada publicação', () => {
    publicar()
    expect(git(origem, 'tag')).toBe('v1.0.0')

    commit('fix: botão')
    publicar()
    commit('feat: tela')
    publicar()

    expect(git(origem, 'tag').split('\n')).toEqual(['v1.0.0', 'v1.0.1', 'v1.1.0'])
    expect(git(origem, 'log', '-1', '--format=%s', 'main')).toBe('chore: versão 1.1.0')
    expect(git(origem, 'show', 'main:VERSAO')).toBe('1.1.0')
    expect(readFileSync(join(pasta, 'CHANGELOG.md'), 'utf8')).toContain('- tela')
  })

  it('sem nada novo, não cria versão', () => {
    publicar()
    publicar()
    expect(git(origem, 'tag')).toBe('v1.0.0')
  })

  it('push recusado não deixa versão pela metade', () => {
    publicar()
    commit('fix: botão')
    const trava = join(origem, 'hooks', 'pre-receive')
    writeFileSync(trava, '#!/bin/sh\nexit 1\n', { mode: 0o755 })

    expect(() => publicar()).toThrow('o push falhou')
    expect(git(pasta, 'tag')).toBe('v1.0.0')
    expect(git(pasta, 'log', '-1', '--format=%s')).toBe('fix: botão')
    expect(git(pasta, 'status', '--porcelain')).toBe('')

    rmSync(trava)
    publicar()
    expect(git(origem, 'tag').split('\n')).toEqual(['v1.0.0', 'v1.0.1'])
  })

  it('commit de versão recusado devolve a pasta limpa', () => {
    publicar()
    commit('fix: botão')
    writeFileSync(join(pasta, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })

    expect(() => publicar()).toThrow('não consegui criar')
    expect(git(pasta, 'status', '--porcelain')).toBe('')
  })

  it('não publica com alteração sem commit', () => {
    writeFileSync(join(pasta, 'solto.txt'), 'x')
    expect(() => publicar()).toThrow('há alterações sem commit')
    expect(git(origem, 'tag')).toBe('')
  })
})
