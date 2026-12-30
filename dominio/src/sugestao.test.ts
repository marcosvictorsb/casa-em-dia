import { describe, expect, it } from 'vitest'
import { sugerirDivisao, type MarcacaoAnterior } from './sugestao'

// Todos os dados são fictícios.
const marcacao = (
  data: string,
  tipo: Exclude<MarcacaoAnterior['divisao']['tipo'], 'personalizado'>,
  descricao = 'MERCADO FICTICIO',
): MarcacaoAnterior => ({ data, descricao, divisao: { tipo } })

describe('sugestão de divisão', () => {
  it('sem histórico, é só de quem importa', () => {
    expect(sugerirDivisao('MERCADO FICTICIO', [])).toEqual({ tipo: 'soDono' })
    expect(sugerirDivisao('MERCADO FICTICIO', [], 'outra')).toEqual({ tipo: 'soOutra' })
  })

  it('repete a marcação da mesma loja', () => {
    const historico = [marcacao('2026-11-03', 'meio')]
    expect(sugerirDivisao('mercado    fictício', historico)).toEqual({ tipo: 'meio' })
  })

  it('ignora outras lojas', () => {
    const historico = [marcacao('2026-11-03', 'meio', 'PADARIA FICTICIA')]
    expect(sugerirDivisao('MERCADO FICTICIO', historico)).toEqual({ tipo: 'soDono' })
  })

  it('usa a marcação mais recente, em qualquer ordem', () => {
    const historico = [
      marcacao('2026-11-03', 'proporcional'),
      marcacao('2026-09-01', 'meio'),
    ]
    expect(sugerirDivisao('MERCADO FICTICIO', historico)).toEqual({ tipo: 'proporcional' })
    expect(sugerirDivisao('MERCADO FICTICIO', historico.reverse())).toEqual({
      tipo: 'proporcional',
    })
  })

  it('fica no padrão se a data mais recente tem marcações diferentes', () => {
    const historico = [marcacao('2026-11-03', 'meio'), marcacao('2026-11-03', 'soOutra')]
    expect(sugerirDivisao('MERCADO FICTICIO', historico)).toEqual({ tipo: 'soDono' })
  })

  it('não reaproveita valor personalizado', () => {
    const historico: MarcacaoAnterior[] = [
      marcacao('2026-09-01', 'meio'),
      {
        data: '2026-11-03',
        descricao: 'MERCADO FICTICIO',
        divisao: { tipo: 'personalizado', parteDono: 100, parteOutra: 200 },
      },
    ]
    expect(sugerirDivisao('MERCADO FICTICIO', historico)).toEqual({ tipo: 'soDono' })
  })

  it('recusa pessoa inválida', () => {
    expect(() => sugerirDivisao('LOJA', [], 'x' as 'dono')).toThrow('Pessoa inválida')
  })
})
