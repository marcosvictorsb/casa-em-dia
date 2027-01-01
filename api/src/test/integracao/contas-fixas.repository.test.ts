import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { DadosDaContaFixa } from '@domains/contas-fixas/entity'
import { ContaFixaRepository, GeracaoRepository } from '@domains/contas-fixas/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let contas: ContaFixaRepository
let geracao: GeracaoRepository
/** Duas casas, cada uma com o dono e a outra pessoa. */
let casas: { dono: UsuarioLogado; outra: UsuarioLogado }[]

const MES = '2026-12'

beforeAll(() => {
  banco = prepararBancoDeTeste()
  contas = new ContaFixaRepository(banco)
  geracao = new GeracaoRepository(banco)
}, 60_000)

beforeEach(async () => {
  await esvaziar(banco)
  casas = []
  for (const numero of [1, 2]) {
    const { id: casaId } = await banco.casa.create({ data: { nome: `Casa ${numero}` } })
    const criar = async (papel: Papel): Promise<UsuarioLogado> => {
      const nome = `${papel} ${numero}`
      const email = `${papel.toLowerCase()}${numero}@exemplo.com`
      const { id } = await banco.usuario.create({
        data: { casaId, nome, papel, email, senhaHash: 'hash-ficticio' },
      })
      return { id, casaId, nome, papel, email }
    }
    casas.push({ dono: await criar('DONO'), outra: await criar('OUTRA') })
  }
})

afterAll(async () => {
  await esvaziar(banco)
  await banco.$disconnect()
})

const dados = (pagoPorId: number, mudancas: Partial<DadosDaContaFixa> = {}): DadosDaContaFixa => ({
  pagoPorId,
  descricao: 'Conta fictícia',
  categoria: 'Moradia',
  formaPagamento: 'PIX',
  valorCentavos: 1000,
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  diaVencimento: 31,
  mesInicio: MES,
  ...mudancas,
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('contas fixas de %s', (eu, ela) => {
  const usuarios = () => {
    const [minha, alheia] = casas
    return { um: minha![eu], dois: minha![ela], vizinho: alheia![eu] }
  }
  const soDe = (quem: 'dono' | 'outra') => (quem === 'dono' ? 'SO_DONO' : 'SO_OUTRA')

  it('o outro não vê a privada, e a outra casa não vê nada', async () => {
    const { um, dois, vizinho } = usuarios()
    const { id } = await contas.criar(um, dados(um.id, { divisao: soDe(eu) }))
    expect(await contas.visiveis(um, 7000)).toMatchObject([{ id, pagoPor: { papel: um.papel } }])
    for (const alheio of [dois, vizinho]) {
      expect(await contas.visiveis(alheio, 7000)).toEqual([])
      expect(await contas.buscarVisivel(alheio, 7000, id)).toBeNull()
    }
    await expect(contas.buscar(vizinho, id)).rejects.toThrow()
  })

  it('só o pagador altera ou desativa', async () => {
    const { um, dois, vizinho } = usuarios()
    const { id } = await contas.criar(um, dados(um.id))
    for (const alheio of [dois, vizinho]) {
      expect(await contas.atualizarDoPagador(alheio, id, dados(alheio.id))).toBe(false)
      await contas.desativarDoPagador(alheio, id)
    }
    expect(await contas.buscar(um, id)).toMatchObject({ pagoPorId: um.id, ativa: true })
    expect(await contas.atualizarDoPagador(um, id, dados(um.id, { valorCentavos: 5 }))).toBe(true)
    await contas.desativarDoPagador(um, id)
    expect(await contas.buscar(um, id)).toMatchObject({ valorCentavos: 5, ativa: false })
  })

  it('o pagador é sempre da própria casa', async () => {
    const { um, dois } = usuarios()
    expect(await contas.idDoPagador(um, eu)).toBe(um.id)
    expect(await contas.idDoPagador(um, ela)).toBe(dois.id)
  })

  it('a geração só alcança as contas da casa', async () => {
    const { um, vizinho } = usuarios()
    const { id } = await contas.criar(um, dados(um.id))
    expect(await geracao.ativasIniciadas(vizinho, MES)).toEqual([])
    expect(await geracao.ativasIniciadas(vizinho, MES, id)).toEqual([])
    await expect(geracao.travar(vizinho, id)).rejects.toThrow()
    await contas.desativarDoPagador(um, id)
    await expect(geracao.ativar(vizinho, id)).rejects.toThrow()
    expect(await contas.buscar(um, id)).toMatchObject({ ativa: false })
  })

  it('registra o mês e cria o lançamento, sem repetir o mês', async () => {
    const { um } = usuarios()
    const { id } = await contas.criar(um, dados(um.id))
    const [conta] = await geracao.ativasIniciadas(um, MES)
    await geracao.registrarMeses(um, id, [MES])
    await geracao.criarLancamentos(um, conta!, [MES])
    expect(await geracao.travar(um, id)).toMatchObject({ meses: [{ mes: MES }] })
    expect(await banco.lancamento.findMany()).toMatchObject([
      { casaId: um.casaId, pagoPorId: um.id, contaFixaId: id, data: new Date('2026-12-31') },
    ])
    await expect(geracao.registrarMeses(um, id, [MES])).rejects.toThrow()
  })
})
