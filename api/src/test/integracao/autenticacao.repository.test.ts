import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  SessaoRepository,
  SessaoRepositoryForaDeTransacao,
  UsuarioRepository,
} from '@domains/autenticacao/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let usuarios: UsuarioRepository
let sessoes: SessaoRepository
let um: UsuarioLogado
let dois: UsuarioLogado

const amanha = () => new Date(Date.now() + 86_400_000)
const ontem = () => new Date(Date.now() - 86_400_000)
const ids = async () =>
  (await banco.sessao.findMany({ orderBy: { id: 'asc' } })).map((s) => s.id)

beforeAll(() => {
  banco = prepararBancoDeTeste()
  usuarios = new UsuarioRepository(banco)
  sessoes = new SessaoRepositoryForaDeTransacao(banco)
}, 60_000)

beforeEach(async () => {
  await esvaziar(banco)
  await usuarios.criarCasa('Casa fictícia', [
    { papel: 'DONO', nome: 'Pessoa Um', email: 'um@exemplo.com', senhaHash: 'hash-um' },
    { papel: 'OUTRA', nome: 'Pessoa Dois', email: 'dois@exemplo.com', senhaHash: 'hash-dois' },
  ])
  const publico = async (email: string): Promise<UsuarioLogado> => {
    const { id, casaId, papel, nome } = (await usuarios.porEmail(email))!
    return { id, casaId, papel, nome, email }
  }
  um = await publico('um@exemplo.com')
  dois = await publico('dois@exemplo.com')
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

describe.each([
  ['o dono', () => [um, dois] as const],
  ['a outra pessoa', () => [dois, um] as const],
])('autenticação de %s', (_quem, pessoas) => {
  let eu: UsuarioLogado
  let alheio: UsuarioLogado

  beforeEach(async () => {
    ;[eu, alheio] = pessoas()
    await sessoes.abrir({ id: 'minha', usuarioId: eu.id, expiraEm: amanha() })
    await sessoes.abrir({ id: 'alheia', usuarioId: alheio.id, expiraEm: amanha() })
  })

  it('a sessão só vale com o próprio dono e dentro do prazo', async () => {
    expect(await sessoes.usuarioEmVigor({ id: 'minha', usuarioId: eu.id })).toStrictEqual(eu)
    expect(await sessoes.usuarioEmVigor({ id: 'minha', usuarioId: alheio.id })).toBeNull()
    await banco.sessao.update({ where: { id: 'minha' }, data: { expiraEm: ontem() } })
    expect(await sessoes.usuarioEmVigor({ id: 'minha', usuarioId: eu.id })).toBeNull()
  })

  it('abrir apaga as vencidas só da própria pessoa', async () => {
    await banco.sessao.updateMany({ data: { expiraEm: ontem() } })
    await sessoes.abrir({ id: 'nova', usuarioId: eu.id, expiraEm: amanha() })
    expect(await ids()).toEqual(['alheia', 'nova'])
  })

  it('encerrar não alcança a sessão do outro', async () => {
    await sessoes.encerrar({ id: 'alheia', usuarioId: eu.id })
    expect(await ids()).toEqual(['alheia', 'minha'])
    await sessoes.encerrar({ id: 'minha', usuarioId: eu.id })
    expect(await ids()).toEqual(['alheia'])
  })

  it('encerrar todas e descartar', async () => {
    await sessoes.encerrarTodas(eu.id)
    expect(await ids()).toEqual(['alheia'])
    await sessoes.descartar('alheia')
    expect(await ids()).toEqual([])
  })

  it('troca só a própria senha, e só se a atual ainda vale', async () => {
    const antes = await usuarios.senhaHashDe(eu.id)
    const doOutro = await usuarios.senhaHashDe(alheio.id)
    expect(await usuarios.trocarSenha(eu.id, doOutro, 'novo')).toBe(false)
    expect(await usuarios.trocarSenha(eu.id, antes, 'novo')).toBe(true)
    expect((await usuarios.porId(eu.id))?.senhaHash).toBe('novo')
    expect(await usuarios.senhaHashDe(alheio.id)).toBe(doOutro)
    expect(await usuarios.contar()).toBe(2)
  })
})
