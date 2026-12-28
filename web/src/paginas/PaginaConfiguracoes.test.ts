// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi } from '../testes/montar'
import { alex, base, limpo, rafa } from '../testes/resumo'

const rotas = (quem = rafa) => ({
  ...base(quem),
  'GET /api/percentual?mes=2026-12': () =>
    json({ mes: '2026-12', percentualDono: 7000, podeEditar: quem.pessoa === 'dono' }),
  'GET /api/rendas?mes=2026-12': () => json([{ id: 1, mes: '2026-12', valorCentavos: 400000 }]),
  'GET /api/reservas?mes=2026-12': () =>
    json([
      { id: 1, mes: '2026-12', descricao: 'Viagem', valorCentavos: 30000 },
      { id: 2, mes: '2026-12', descricao: 'Curso', valorCentavos: 10000 },
    ]),
})

async function abrirCom(extra = {}, quem = rafa) {
  const api = simularApi({ ...rotas(quem), ...extra })
  const { tela } = await abrir('/configuracoes')
  const enviado = (metodo: string) =>
    JSON.parse(String(api.mock.calls.find(([, o]) => o?.method === metodo)?.[1]?.body))
  const enviar = async (seletor: string) => {
    await tela.get(`${seletor} form`).trigger('submit')
    await flushPromises()
  }
  return { api, tela, enviado, enviar }
}

describe('PaginaConfiguracoes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('salva o salário em centavos', async () => {
    const { tela, enviado, enviar } = await abrirCom({
      'PUT /api/rendas/2026-12': () => json({}),
    })
    await tela.get('#salario').setValue('5.000,50')
    await enviar('.salario')
    expect(enviado('PUT')).toEqual({ valorCentavos: 500050 })
    expect(tela.get('.salario [role="status"]').text()).toBe('Salário salvo.')
  })

  it('soma e cria reservas', async () => {
    const { tela, enviado, enviar } = await abrirCom({
      'POST /api/reservas': () => json({}, 201),
    })
    expect(limpo(tela.get('.reservas').text())).toContain('R$ 400,00')
    await tela.get('#reserva-descricao').setValue(' Poupança ')
    await tela.get('#reserva-valor').setValue('50')
    await enviar('.reservas')
    expect(enviado('POST')).toEqual({
      mes: '2026-12',
      descricao: 'Poupança',
      valorCentavos: 5000,
    })
  })

  it('o dono muda o percentual em pontos base', async () => {
    const { tela, enviado, enviar } = await abrirCom({
      'PUT /api/percentual/2026-12': () => json({}),
    })
    expect(tela.get('.regra').text()).toContain('meses futuros que já têm gastos mantêm')
    await tela.get('#percentual').setValue('101')
    await enviar('.percentual')
    expect(tela.get('.percentual [role="alert"]').text()).toContain('de 0 a 100')

    await tela.get('#percentual').setValue('72,5')
    await enviar('.percentual')
    expect(enviado('PUT')).toEqual({ percentualDono: 7250 })
  })

  it('a outra pessoa só vê o percentual', async () => {
    const { tela } = await abrirCom({}, alex)
    expect(tela.find('#percentual').exists()).toBe(false)
    expect(tela.find('.percentual button').exists()).toBe(false)
    expect(tela.get('.percentual').text()).toContain('Somente Rafa')
    expect(tela.get('.salario').text()).toContain('Rafa não vê')
  })

  it('mês sem salário nem reserva', async () => {
    const { tela } = await abrirCom({
      'GET /api/rendas?mes=2026-12': () => json([]),
      'GET /api/reservas?mes=2026-12': () => json([]),
    })
    expect(tela.text()).toContain('Nenhum salário cadastrado')
    expect(tela.text()).toContain('Nenhuma reserva')
    expect(tela.find('.remover-salario').exists()).toBe(false)
  })

  it('pede o salário antes dos descontos lançados no app', async () => {
    const { tela } = await abrirCom()
    expect(tela.get('.salario').text()).toContain('Salário antes dos descontos lançados no app')
    expect(tela.get('.ajuda-do-salario').text()).toContain('já é abatido na sobra')
    expect(tela.text()).not.toContain('líquida')
  })
})
