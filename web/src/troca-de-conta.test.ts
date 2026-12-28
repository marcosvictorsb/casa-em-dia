// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrir, json, simularApi } from './testes/montar'
import { alex, base, rafa } from './testes/resumo'

/** API em que o cookie pode passar a ser de outra conta, como em outra aba. */
function comDuasContas() {
  let quem = rafa
  const api = simularApi({
    ...base(),
    'GET /api/eu': () => json(quem),
    'GET /api/percentual?mes=2026-12': () =>
      json({ mes: '2026-12', percentualDono: 7000, podeEditar: quem === rafa }),
    'GET /api/rendas?mes=2026-12': () =>
      json([{ id: 1, mes: '2026-12', valorCentavos: quem === rafa ? 400000 : 250000 }]),
    'GET /api/reservas?mes=2026-12': () => json([]),
    'PUT /api/rendas/2026-12': () => json({}),
    'POST /api/reservas': () => json({}, 201),
  })
  const gravacoes = () => api.mock.calls.filter(([, o]) => o?.method)
  return { gravacoes, trocar: () => (quem = alex) }
}

const valorDoSalario = (tela: Awaited<ReturnType<typeof abrir>>['tela']) =>
  (tela.get('#salario').element as HTMLInputElement).value

describe('outra conta em outra aba', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each([
    ['salário', '.salario', '#salario'],
    ['reserva', '.reservas', '#reserva-valor'],
  ])('não grava %s digitado por outra pessoa', async (_nome, cartao, campo) => {
    const { gravacoes, trocar } = comDuasContas()
    const { tela } = await abrir('/configuracoes')
    if (cartao === '.reservas') await tela.get('#reserva-descricao').setValue('Viagem')
    await tela.get(campo).setValue('9.999,00')

    trocar()
    await tela.get(`${cartao} form`).trigger('submit')
    await flushPromises()

    expect(gravacoes()).toHaveLength(0)
    expect(tela.get('.troca-de-conta').text()).toContain('você está como Alex')
    expect(valorDoSalario(tela)).toBe('2.500,00')
    expect((tela.get(campo).element as HTMLInputElement).value).not.toBe('9.999,00')
    expect(tela.get('aside').text()).toContain('Alex')
  })

  it('ao voltar o foco, descarta os dados e recarrega', async () => {
    const { trocar } = comDuasContas()
    const { tela } = await abrir('/configuracoes')
    expect(valorDoSalario(tela)).toBe('4.000,00')

    trocar()
    window.dispatchEvent(new Event('focus'))
    await flushPromises()

    expect(valorDoSalario(tela)).toBe('2.500,00')
    expect(tela.find('#percentual').exists()).toBe(false)
  })

  it('ao trocar de mês, não mostra dados da outra conta como se fossem da primeira', async () => {
    const { trocar } = comDuasContas()
    const { tela } = await abrir('/configuracoes')
    trocar()
    // Volta ao mesmo mês para recarregar
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await tela.get('[aria-label="Mês anterior"]').trigger('click')
    await flushPromises()

    expect(tela.get('.troca-de-conta').text()).toContain('Alex')
  })
})
