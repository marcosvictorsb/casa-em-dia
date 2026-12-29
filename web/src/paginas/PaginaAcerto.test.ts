// @vitest-environment happy-dom
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PagamentoDoAcerto, ResumoDoMes } from '../lancamentos/tipos'
import { abrir, json, simularApi } from '../testes/montar'
import { alex, base, limpo, previsao, rafa, resumo } from '../testes/resumo'

const pagamento = (extra: Partial<PagamentoDoAcerto> = {}): PagamentoDoAcerto => ({
  id: 7,
  de: 'outra',
  valor: 10000,
  data: '2026-12-20',
  podeDesfazer: true,
  ...extra,
})

const emParte = resumo({
  pagamentos: [pagamento()],
  saldo: { de: 'outra', para: 'dono', falta: 18500, quitado: false },
})

const corpoDoPost = (api: ReturnType<typeof simularApi>) =>
  JSON.parse(String(api.mock.calls.find(([, o]) => o?.method === 'POST')?.[1]?.body))

async function abrirCom(dados: ResumoDoMes = resumo(), rotas = {}, quem = rafa) {
  const api = simularApi({ ...base(quem, dados), ...rotas })
  const { tela, router } = await abrir('/acerto')
  return { api, tela, router }
}

describe('PaginaAcerto', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 27, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('detalha o exemplo em blocos', async () => {
    const { tela } = await abrirCom()
    expect(limpo(tela.get('.frase').text())).toBe('Alex te passa R$ 285,00')
    expect(tela.findAll('details .total').map((t) => limpo(t.text()))).toEqual([
      'R$ 435,00',
      'R$ 200,00',
      '- R$ 350,00',
    ])
    expect(limpo(tela.get('.valor-do-acerto').text())).toContain('R$ 285,00')
    expect(tela.get('.historico').text()).toContain('Nenhum pagamento')
  })

  it('marca o total como pago e recarrega', async () => {
    const { api, tela } = await abrirCom(resumo(), {
      'POST /api/acerto/pagamentos': () => json({ id: 1 }, 201),
    })
    await tela.get('.pagar-tudo').trigger('click')
    await tela.get('dialog form').trigger('submit')
    await flushPromises()
    expect(corpoDoPost(api)).toEqual({
      mes: '2026-12',
      valor: 28500,
      faltaVista: 28500,
      data: '2026-12-27',
    })
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('pagamento parcial não passa do que falta', async () => {
    const { api, tela } = await abrirCom(resumo(), {
      'POST /api/acerto/pagamentos': () => json({ id: 1 }, 201),
    })
    await tela.get('.pagar-parte').trigger('click')
    await tela.get('#valor').setValue('300,00')
    await tela.get('dialog form').trigger('submit')
    expect(tela.get('dialog [role="alert"]').text()).toContain('entre R$ 0,01')

    await tela.get('#valor').setValue('100,00')
    await tela.get('dialog form').trigger('submit')
    await flushPromises()
    expect(corpoDoPost(api)).toMatchObject({ valor: 10000, faltaVista: 28500 })
  })

  it('se o acerto mudou (409), avisa e recarrega', async () => {
    const { api, tela } = await abrirCom(resumo(), {
      'POST /api/acerto/pagamentos': () => json({ erro: 'O acerto mudou' }, 409),
    })
    await tela.get('.pagar-tudo').trigger('click')
    await tela.get('dialog form').trigger('submit')
    await flushPromises()
    expect(tela.find('dialog').exists()).toBe(false)
    expect(tela.get('.aviso').text()).toBe('O acerto mudou')
    expect(api.mock.calls.filter(([url]) => url === '/api/resumo?mes=2026-12')).toHaveLength(2)
  })

  it('quem passa o dinheiro não marca como pago nem desfaz', async () => {
    const dados = resumo({
      ...emParte,
      eu: 'outra',
      podeMarcarComoPago: false,
      pagamentos: [pagamento({ podeDesfazer: false })],
    })
    const { tela } = await abrirCom(dados, {}, alex)
    expect(limpo(tela.get('.frase').text())).toBe('Você passa R$ 185,00 para Rafa')
    expect(tela.find('.pagar-tudo').exists()).toBe(false)
    expect(tela.find('.desfazer').exists()).toBe(false)
    expect(tela.text()).toContain('Rafa registra aqui')
  })

  it('só desfaz depois de confirmar', async () => {
    const { api, tela } = await abrirCom(emParte, {
      'DELETE /api/acerto/pagamentos/7': () => new Response(null, { status: 204 }),
    })
    const apagou = () => api.mock.calls.some(([, o]) => o?.method === 'DELETE')
    expect(tela.get('.situacao').text()).toBe('Pago em parte')

    await tela.get('.desfazer').trigger('click')
    expect(apagou()).toBe(false)
    await tela.get('.confirmar').trigger('click')
    await flushPromises()
    expect(apagou()).toBe(true)
    expect(tela.find('dialog').exists()).toBe(false)
  })

  it('mostra o mês quitado', async () => {
    const { tela } = await abrirCom(
      resumo({
        pagamentos: [pagamento({ valor: 28500 })],
        saldo: { de: null, para: null, falta: 0, quitado: true },
        podeMarcarComoPago: false,
      }),
    )
    expect(tela.get('.frase').text()).toBe('Acerto quitado')
    expect(tela.get('.situacao').text()).toBe('Quitado')
    expect(tela.find('.pagar-tudo').exists()).toBe(false)
  })

  it('avisa quando o saldo se inverte', async () => {
    const { tela } = await abrirCom(
      resumo({
        pagamentos: [pagamento({ valor: 30000 })],
        saldo: { de: 'dono', para: 'outra', falta: 1500, quitado: false },
        podeMarcarComoPago: false,
      }),
    )
    expect(limpo(tela.get('.frase').text())).toBe('Você passa R$ 15,00 para Alex')
    expect(tela.get('.situacao').text()).toBe('Devolução pendente')
    expect(tela.text()).toContain('precisa ser devolvida')
  })

  it('devolução de pagamento anterior não vira "Pago em parte"', async () => {
    const { tela } = await abrirCom(
      resumo({
        pagamentos: [pagamento({ de: 'dono', valor: 5000 })],
        saldo: { de: 'outra', para: 'dono', falta: 33500, quitado: false },
      }),
    )
    expect(tela.get('.situacao').text()).toBe('Aguardando pagamento')
    expect(limpo(tela.get('.explicacao').text())).toContain(
      'inclui a devolução de um pagamento anterior de Rafa para Alex',
    )
  })

  it('abatimento negativo soma, sem dois sinais', async () => {
    const dados = resumo()
    const itens = dados.acerto.itens.map((item) =>
      item.pagoPor === 'outra'
        ? { ...item, valor: -50000, parteDono: -35000, parteOutra: -15000 }
        : item,
    )
    const { tela } = await abrirCom({ ...dados, acerto: { ...dados.acerto, itens } })
    expect(limpo(tela.findAll('details .total')[2]!.text())).toBe('+ R$ 350,00')
    expect(limpo(tela.get('.destaque dl').text())).toContain('Abatimento+ R$ 350,00')
    expect(tela.text()).not.toMatch(/-\s*-/)
  })

  it('em mês futuro, mostra a previsão sem permitir pagar', async () => {
    simularApi(previsao())
    const { tela } = await abrir('/acerto')
    await tela.get('[aria-label="Próximo mês"]').trigger('click')
    await flushPromises()
    expect(tela.find('.aviso-previsao').exists()).toBe(true)
    expect(limpo(tela.get('.frase').text())).toBe('Alex vai te passar R$ 300,00')
    expect(limpo(tela.get('.valor-do-acerto').text())).toContain('Acerto previsto')
    expect(tela.get('.destaque .selo-previsto').text()).toBe('Previsto')
    expect(tela.get('details .selo-previsto').text()).toBe('Previsto')
    expect(tela.find('.pagar-tudo').exists()).toBe(false)
    expect(tela.find('.pagar-parte').exists()).toBe(false)
    expect(tela.get('.sem-pagamento').text()).toContain('quando Janeiro de 2027 chegar')
    expect(tela.find('.historico').exists()).toBe(false)
  })
})
