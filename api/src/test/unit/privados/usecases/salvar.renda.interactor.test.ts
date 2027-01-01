import { beforeEach, describe, expect, it } from 'vitest'
import { SalvarRendaInteractor } from '@domains/privados/usecases'
import { Presenter } from '@protocols/presenter'
import { RendaRepositoryMock } from '../mocks/privados.repository.mock'
import { dono, outra } from '../../../apoio/usuarios.mock'

let rendas: RendaRepositoryMock
let interactor: SalvarRendaInteractor
let travadas: number[]

beforeEach(async () => {
  rendas = new RendaRepositoryMock()
  travadas = []
  interactor = new SalvarRendaInteractor({
    transacao: {
      executar: (casaId, bloco) => {
        travadas.push(casaId)
        return bloco({ rendas })
      },
    },
    presenter: new Presenter(),
  })
  await rendas.salvar(dono, '2026-12', 111)
  await rendas.salvar(outra, '2026-12', 222)
})

const salvar = (mes: unknown, corpo: unknown) => interactor.execute({ usuario: outra, mes, corpo })

describe('salvar renda', () => {
  it('substitui só a própria, com a casa travada', async () => {
    expect(await salvar('2026-12', { valorCentavos: 0, usuarioId: dono.id })).toStrictEqual({
      status: 200,
      body: { id: 2, mes: '2026-12', valorCentavos: 0 },
    })
    expect(travadas).toEqual([outra.casaId])
    expect(await rendas.doMes(dono, '2026-12')).toMatchObject([{ valorCentavos: 111 }])
  })

  it('confere o mês antes do corpo', async () => {
    expect(await salvar('2026-13', {})).toStrictEqual({
      status: 400,
      body: { erro: 'Informe o mês no formato AAAA-MM' },
    })
    expect(travadas).toEqual([])
  })

  it.each([
    [{ valorCentavos: -1 }, 'valorCentavos'],
    [{ valorCentavos: 1.5 }, 'valorCentavos'],
    [undefined, ''],
  ])('recusa o corpo %j', async (corpo, campo) => {
    expect(await salvar('2026-12', corpo)).toStrictEqual({
      status: 400,
      body: { erro: 'Confira o salário', campos: [campo] },
    })
    expect(travadas).toEqual([])
  })
})
