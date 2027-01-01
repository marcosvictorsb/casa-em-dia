import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { RendaRepository, ReservaRepository } from '@domains/privados/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let rendas: RendaRepository
let reservas: ReservaRepository
let um: UsuarioLogado
let dois: UsuarioLogado

const MES = '2026-12'
const mercado = { mes: MES, descricao: 'Reserva fictícia', valorCentavos: 100 }

beforeAll(() => {
  banco = prepararBancoDeTeste()
  rendas = new RendaRepository(banco)
  reservas = new ReservaRepository(banco)
}, 60_000)

// Os dois na mesma casa: a casa não separa o que é privado
beforeEach(async () => {
  await esvaziar(banco)
  const { id: casaId } = await banco.casa.create({
    data: { nome: 'Casa fictícia' },
  })
  const criar = async (nome: string, papel: Papel): Promise<UsuarioLogado> => {
    const email = `${nome.toLowerCase().replaceAll(' ', '.')}@exemplo.com`
    const { id } = await banco.usuario.create({
      data: { casaId, nome, papel, email, senhaHash: 'hash-ficticio' },
    })
    return { id, casaId, nome, papel, email }
  }
  um = await criar('Pessoa Um', 'DONO')
  dois = await criar('Pessoa Dois', 'OUTRA')
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

describe.each([
  ['o dono', () => [um, dois] as const],
  ['a outra pessoa', () => [dois, um] as const],
])('dados privados de %s', (_quem, pessoas) => {
  let eu: UsuarioLogado
  let alheio: UsuarioLogado

  beforeEach(() => {
    ;[eu, alheio] = pessoas()
  })

  it('o outro não lê o salário', async () => {
    const minha = await rendas.salvar(eu, MES, 111)
    expect(await rendas.doMes(alheio, MES)).toEqual([])
    expect(await rendas.doMes(eu, MES)).toStrictEqual([minha])
  })

  it('o outro, ao salvar o dele, não altera o meu', async () => {
    const minha = await rendas.salvar(eu, MES, 111)
    const dele = await rendas.salvar(alheio, MES, 222)
    expect(dele.id).not.toBe(minha.id)
    expect(await rendas.salvar(alheio, MES, 333)).toStrictEqual({
      ...dele,
      valorCentavos: 333,
    })
    expect(await rendas.doMes(eu, MES)).toStrictEqual([minha])
  })

  it('o outro não apaga o salário', async () => {
    const minha = await rendas.salvar(eu, MES, 111)
    expect(await rendas.excluir(alheio, MES)).toBe(false)
    expect(await rendas.doMes(eu, MES)).toStrictEqual([minha])
    expect(await rendas.excluir(eu, MES)).toBe(true)
  })

  it('o outro não lê a reserva, e a criada é de quem criou', async () => {
    const minha = await reservas.criar(eu, mercado)
    expect(await reservas.doMes(alheio, MES)).toEqual([])
    expect(await reservas.doMes(eu, MES)).toStrictEqual([minha])
  })

  it('um usuarioId a mais nos dados não muda o dono da reserva', async () => {
    const forjados = { ...mercado, usuarioId: alheio.id }
    const minha = await reservas.criar(eu, forjados)
    expect(await reservas.atualizar(eu, minha.id, forjados)).toBe(true)
    expect(await reservas.doMes(alheio, MES)).toEqual([])
    expect(await reservas.doMes(eu, MES)).toStrictEqual([minha])
  })

  it('o outro não altera a reserva', async () => {
    const minha = await reservas.criar(eu, mercado)
    expect(
      await reservas.atualizar(alheio, minha.id, {
        ...mercado,
        valorCentavos: 999,
      }),
    ).toBe(false)
    expect(await reservas.doMes(eu, MES)).toStrictEqual([minha])
  })

  it('o outro não apaga a reserva', async () => {
    const minha = await reservas.criar(eu, mercado)
    expect(await reservas.excluir(alheio, minha.id)).toBe(false)
    expect(await reservas.doMes(eu, MES)).toStrictEqual([minha])
    expect(await reservas.excluir(eu, minha.id)).toBe(true)
  })
})
