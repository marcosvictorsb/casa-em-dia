import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PessoaRepository } from '@domains/leitura/repository'
import type { Banco } from '@infra/database/banco'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let pessoas: PessoaRepository
let minha: { casaId: number }
let alheia: { casaId: number }

beforeAll(() => {
  banco = prepararBancoDeTeste()
  pessoas = new PessoaRepository(banco)
}, 60_000)

beforeEach(async () => {
  await esvaziar(banco)
  const criarCasa = async (nome: string, ...membros: [string, Papel][]) => {
    const { id: casaId } = await banco.casa.create({ data: { nome } })
    for (const [membro, papel] of membros) {
      const email = `${membro.toLowerCase().replaceAll(' ', '.')}@exemplo.com`
      await banco.usuario.create({
        data: { casaId, nome: membro, papel, email, senhaHash: 'hash-ficticio' },
      })
    }
    return { casaId }
  }
  // A outra é criada antes, para a ordem não depender do id
  minha = await criarCasa('Minha casa', ['Pessoa Dois', 'OUTRA'], ['Pessoa Um', 'DONO'])
  alheia = await criarCasa('Casa alheia', ['Pessoa Tres', 'DONO'])
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

describe('PessoaRepository com duas casas', () => {
  it('daCasa traz só a própria casa, o dono primeiro, só com nome e papel', async () => {
    expect(await pessoas.daCasa(minha)).toStrictEqual([
      { nome: 'Pessoa Um', papel: 'DONO' },
      { nome: 'Pessoa Dois', papel: 'OUTRA' },
    ])
    expect(await pessoas.daCasa(alheia)).toStrictEqual([{ nome: 'Pessoa Tres', papel: 'DONO' }])
  })
})
