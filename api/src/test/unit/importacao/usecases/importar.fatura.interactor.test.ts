import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FaturaEntity } from '@domains/importacao/entity'
import { ImportarFaturaInteractor } from '@domains/importacao/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { conta, ImportacaoRepositoryMock, TEXTO } from '../mocks/importacao.repository.mock'

function montar() {
  const importacoes = new ImportacaoRepositoryMock()
  const percentuais = new PercentualRepositoryMock()
  const casasTravadas: number[] = []
  const interactor = new ImportarFaturaInteractor({
    percentuais,
    transacao: {
      executar: (casaId, bloco) => {
        casasTravadas.push(casaId)
        return bloco({ importacoes, percentuais })
      },
    },
    presenter: new Presenter(),
  })
  return { interactor, importacoes, casasTravadas }
}

const leitura = FaturaEntity.ler(TEXTO) as Extract<
  ReturnType<typeof FaturaEntity.ler>,
  { fatura: unknown }
>
const chave = [...leitura.fatura.itens.keys()][0]!
const corpo = (itens: object[] = [{ chave, incluir: true }]) => ({
  mes: '2026-12',
  texto: TEXTO,
  itens,
})

describe.each([
  ['dono', dono, outra, 'soDono'],
  ['outra', outra, dono, 'soOutra'],
] as const)('importar fatura: %s', (_nome, eu, ela, meu) => {
  it('grava como só meu, com a casa do token travada, e não duplica', async () => {
    const { interactor, importacoes, casasTravadas } = montar()
    expect(await interactor.execute({ usuario: eu, corpo: corpo() })).toEqual({
      status: 201,
      body: { mes: '2026-12', importados: 1, jaImportados: 0, vinculados: 0 },
    })
    expect(await interactor.execute({ usuario: eu, corpo: corpo() })).toEqual({
      status: 201,
      body: { mes: '2026-12', importados: 0, jaImportados: 1, vinculados: 0 },
    })
    expect(importacoes.gravados).toMatchObject([{ usuarioId: eu.id, divisao: { tipo: meu } }])
    expect(casasTravadas).toEqual([eu.casaId, eu.casaId])
  })

  it('a importação de uma pessoa não conta para a outra', async () => {
    const { interactor } = montar()
    await interactor.execute({ usuario: ela, corpo: corpo() })
    const resposta = await interactor.execute({ usuario: eu, corpo: corpo() })
    expect(resposta.body).toMatchObject({ importados: 1, jaImportados: 0 })
  })

  it('deixa de fora o não incluído', async () => {
    const { interactor, importacoes } = montar()
    const resposta = await interactor.execute({
      usuario: eu,
      corpo: corpo([{ chave, incluir: false }]),
    })
    expect(resposta.body).toMatchObject({ importados: 0, jaImportados: 0 })
    expect(importacoes.gravados).toEqual([])
  })

  it('recusa chave desconhecida ou repetida e divisão impossível, sem abrir transação', async () => {
    const { interactor, casasTravadas } = montar()
    const desconhecida = createHash('sha256').update('outra').digest('hex')
    for (const itens of [
      [{ chave: desconhecida, incluir: true }],
      [
        { chave, incluir: true },
        { chave, incluir: false },
      ],
      [{ chave, incluir: true, divisao: { tipo: 'personalizado', parteDono: 1, parteOutra: 1 } }],
    ]) {
      const resposta = await interactor.execute({ usuario: eu, corpo: corpo(itens) })
      expect(resposta).toMatchObject({ status: 400, body: { campos: ['itens'] } })
    }
    expect(casasTravadas).toEqual([])
  })

  it('vincula à conta da própria pessoa, com a divisão dela, uma vez só', async () => {
    const { interactor, importacoes } = montar()
    importacoes.contasDe.set(eu.id, [conta()])
    const pedido = corpo([{ chave, incluir: true, contaFixaId: 7, divisao: { tipo: meu } }])
    expect(await interactor.execute({ usuario: eu, corpo: pedido })).toMatchObject({
      status: 201,
      body: { importados: 1, jaImportados: 0, vinculados: 1 },
    })
    expect(importacoes.vinculados).toMatchObject([{ divisao: { tipo: 'meio' }, conta: { id: 7 } }])
    expect(await interactor.execute({ usuario: eu, corpo: pedido })).toMatchObject({
      status: 201,
      body: { importados: 0, jaImportados: 1, vinculados: 0 },
    })
  })

  it('recusa a conta da outra pessoa', async () => {
    const { interactor, importacoes } = montar()
    importacoes.contasDe.set(ela.id, [conta()])
    const resposta = await interactor.execute({
      usuario: eu,
      corpo: corpo([{ chave, incluir: true, contaFixaId: 7 }]),
    })
    expect(resposta).toMatchObject({ status: 400, body: { campos: ['itens'] } })
    expect(importacoes.gravados).toEqual([])
  })
})
