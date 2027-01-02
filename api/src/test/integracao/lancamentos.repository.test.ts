import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { DadosDoLancamento } from '@domains/lancamentos/entity'
import { LancamentoRepository } from '@domains/lancamentos/repository'
import type { Banco } from '@infra/database/banco'
import type { UsuarioLogado } from '@shared/usuario'
import type { Papel } from '../../gerado/prisma/client'
import { esvaziar, prepararBancoDeTeste } from '../apoio/banco-de-teste'

let banco: Banco
let lancamentos: LancamentoRepository
/** Duas casas, cada uma com o dono e a outra pessoa. */
let casas: { dono: UsuarioLogado; outra: UsuarioLogado }[]

const MES = '2026-12'

beforeAll(() => {
  banco = prepararBancoDeTeste()
  lancamentos = new LancamentoRepository(banco)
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

const dados = (
  pagoPorId: number,
  mudancas: Partial<DadosDoLancamento> = {},
): DadosDoLancamento => ({
  pagoPorId,
  descricao: 'Gasto fictício',
  categoria: 'Supermercado',
  formaPagamento: 'PIX',
  valorCentavos: 1000,
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  data: new Date(`${MES}-10`),
  mes: MES,
  ...mudancas,
})

describe.each([
  ['dono', 'outra'],
  ['outra', 'dono'],
] as const)('lançamentos de %s', (eu, ela) => {
  const usuarios = () => {
    const [minha, alheia] = casas
    return { um: minha![eu], dois: minha![ela], vizinho: alheia![eu] }
  }
  const soDe = (quem: 'dono' | 'outra') => (quem === 'dono' ? 'SO_DONO' : 'SO_OUTRA')

  it('o outro não vê o privado, e a outra casa não vê nada', async () => {
    const { um, dois, vizinho } = usuarios()
    const { id } = await lancamentos.criar(um, dados(um.id, { divisao: soDe(eu) }))
    expect(await lancamentos.visiveisDoMes(um, MES)).toMatchObject([
      { id, pagoPor: { papel: um.papel } },
    ])
    for (const alheio of [dois, vizinho]) {
      expect(await lancamentos.visiveisDoMes(alheio, MES)).toEqual([])
      expect(await lancamentos.buscarVisivel(alheio, id)).toBeNull()
      expect(await lancamentos.visiveisPorIds(alheio, [id])).toEqual([])
    }
    await expect(lancamentos.buscar(vizinho, id)).rejects.toThrow()
  })

  it('o dividido os dois veem, e a outra casa não', async () => {
    const { um, dois, vizinho } = usuarios()
    const { id } = await lancamentos.criar(um, dados(um.id))
    expect(await lancamentos.buscarVisivel(dois, id)).toMatchObject({ pagoPorId: um.id })
    expect(await lancamentos.buscarVisivel(vizinho, id)).toBeNull()
  })

  it('só o pagador altera ou exclui', async () => {
    const { um, dois, vizinho } = usuarios()
    const { id } = await lancamentos.criar(um, dados(um.id))
    for (const alheio of [dois, vizinho]) {
      expect(await lancamentos.atualizarDoPagador(alheio, id, dados(alheio.id))).toBe(false)
      expect(await lancamentos.excluirDoPagador(alheio, id)).toBe(false)
      expect(await lancamentos.excluirVariosDoPagador(alheio, [id])).toBe(0)
    }
    expect(await lancamentos.buscar(um, id)).toMatchObject({ pagoPorId: um.id })
    expect(await lancamentos.excluirDoPagador(um, id)).toBe(true)
  })

  it('a edição preserva a chave de importação', async () => {
    const { um } = usuarios()
    const { id } = await lancamentos.criar(um, dados(um.id))
    const chave = { importadoPorId: um.id, chaveImportacao: 'chave-ficticia' }
    await banco.lancamento.update({ where: { id }, data: chave })
    expect(await lancamentos.atualizarDoPagador(um, id, dados(um.id, { valorCentavos: 5 }))).toBe(
      true,
    )
    expect(await banco.lancamento.findUnique({ where: { id } })).toMatchObject({
      ...chave,
      valorCentavos: 5,
    })
  })

  it('o pagador é sempre da própria casa', async () => {
    const { um, dois } = usuarios()
    expect(await lancamentos.idDoPagador(um, eu)).toBe(um.id)
    expect(await lancamentos.idDoPagador(um, ela)).toBe(dois.id)
  })

  it('a previsão só traz contas visíveis, ativas e sem o mês registrado', async () => {
    const { um, dois, vizinho } = usuarios()
    const conta = (mudancas: object = {}) =>
      banco.contaFixa.create({
        data: {
          casaId: um.casaId,
          pagoPorId: um.id,
          descricao: 'Conta fictícia',
          categoria: 'Moradia',
          formaPagamento: 'PIX',
          valorCentavos: 1000,
          divisao: soDe(eu),
          diaVencimento: 10,
          mesInicio: MES,
          ...mudancas,
        },
      })
    const { id } = await conta()
    await conta({ ativa: false })
    await conta({ mesInicio: '2027-03' })
    const registrada = await conta()
    await banco.contaFixaMes.create({
      data: { casaId: um.casaId, contaFixaId: registrada.id, mes: '2027-02' },
    })

    expect(await lancamentos.contasAPrever(um, '2027-02', 7000)).toMatchObject([{ id }])
    expect(await lancamentos.contasAPrever(dois, '2027-02', 7000)).toEqual([])
    expect(await lancamentos.contasAPrever(vizinho, '2027-02', 7000)).toEqual([])
  })
})
