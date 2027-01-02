import { describe, expect, it } from 'vitest'
import { PrevisualizarFaturaInteractor } from '@domains/importacao/usecases'
import { Presenter } from '@protocols/presenter'
import { dono, outra } from '../../../apoio/usuarios.mock'
import { PercentualRepositoryMock } from '../../percentual/mocks/percentual.repository.mock'
import { conta, ImportacaoRepositoryMock, TEXTO } from '../mocks/importacao.repository.mock'

function montar() {
  const importacoes = new ImportacaoRepositoryMock()
  const percentuais = new PercentualRepositoryMock()
  const interactor = new PrevisualizarFaturaInteractor({
    importacoes,
    percentuais,
    presenter: new Presenter(),
  })
  return { interactor, importacoes, percentuais }
}

const corpo = { mes: '2026-12', texto: TEXTO }

describe.each([
  ['dono', dono, outra, 'soDono'],
  ['outra', outra, dono, 'soOutra'],
] as const)('previsualizar fatura: %s', (_nome, eu, ela, meu) => {
  it('lê os itens sem gravar nada, começando como só meu', async () => {
    const { interactor, importacoes, percentuais } = montar()
    const resposta = await interactor.execute({ usuario: eu, corpo })
    expect(resposta).toMatchObject({
      status: 200,
      body: {
        ignorados: 1,
        itens: [{ valor: 10000, divisao: { tipo: meu }, jaImportado: false }],
      },
    })
    expect(importacoes.gravados).toEqual([])
    expect(await percentuais.doMes(eu, '2026-12')).toBe(7000)
  })

  it('não usa o histórico nem as importações da outra pessoa', async () => {
    const { interactor, importacoes } = montar()
    const primeira = await interactor.execute({ usuario: eu, corpo })
    const { chave } = (primeira.body as { itens: { chave: string }[] }).itens[0]!
    importacoes.gravados.push({ chave, usuarioId: ela.id } as never)
    importacoes.historicos.set(ela.id, [
      {
        data: new Date('2026-11-01'),
        descricao: 'MERCADO FICTICIO',
        divisao: 'MEIO',
        parteDonoCentavos: null,
        parteOutraCentavos: null,
      },
    ])
    expect(await interactor.execute({ usuario: eu, corpo })).toEqual(primeira)
  })

  it('sugere só a conta da própria pessoa, e não em item já importado', async () => {
    const { interactor, importacoes } = montar()
    importacoes.contasDe.set(ela.id, [conta()])
    const sem = await interactor.execute({ usuario: eu, corpo })
    expect(sem.body).toMatchObject({ contasDoMes: [], itens: [{ contaFixaSugerida: null }] })

    importacoes.contasDe.set(eu.id, [conta()])
    const com = await interactor.execute({ usuario: eu, corpo })
    expect(com.body).toMatchObject({
      contasDoMes: [{ id: 7, descricao: 'Mercado ficticio', valor: 9000 }],
      itens: [{ contaFixaSugerida: 7 }],
    })
    const { chave } = (com.body as { itens: { chave: string }[] }).itens[0]!
    importacoes.gravados.push({ chave, usuarioId: eu.id } as never)
    const depois = await interactor.execute({ usuario: eu, corpo })
    expect(depois.body).toMatchObject({ itens: [{ contaFixaSugerida: null }] })
  })

  it('recusa corpo e arquivo inválidos', async () => {
    const { interactor } = montar()
    expect(await interactor.execute({ usuario: eu, corpo: { mes: 'x', texto: TEXTO } })).toEqual({
      status: 400,
      body: { erro: 'Confira o mês e o arquivo', campos: ['mes'] },
    })
    const resposta = await interactor.execute({ usuario: eu, corpo: { ...corpo, texto: 'nada' } })
    expect(resposta).toMatchObject({ status: 400, body: { campos: ['texto'] } })
  })
})
