import { describe, expect, it } from 'vitest'
import { AcompanhamentoEntity, type LancamentoLido } from '@domains/acompanhamento/entity'

const item = (extra: Partial<LancamentoLido> = {}): LancamentoLido => ({
  id: 1,
  contaFixaId: null,
  chaveImportacao: null,
  parcelaNumero: null,
  parcelaTotal: null,
  pagoPorId: 1,
  pagoPor: { papel: 'DONO' },
  data: new Date('2026-12-05'),
  mes: '2026-12',
  descricao: 'Item fictício',
  categoria: 'Compras',
  formaPagamento: 'PIX',
  valorCentavos: 10001,
  divisao: 'PROPORCIONAL',
  parteDonoCentavos: null,
  parteOutraCentavos: null,
  previsto: false,
  ...extra,
})

const doMes = (lancamentos: LancamentoLido[]) => ({ lancamentos, percentualDono: 7000 })

describe('AcompanhamentoEntity', () => {
  const lancamentos = [
    item({ contaFixaId: 3, formaPagamento: 'CARTAO' }),
    item({ formaPagamento: 'CARTAO', parcelaNumero: 1, parcelaTotal: 2 }),
    item(),
    item({ formaPagamento: 'CARTAO', valorCentavos: -10001 }),
  ]

  it('conta cada item em uma origem só, arredondando item a item', () => {
    expect(AcompanhamentoEntity.origem(doMes(lancamentos), 'dono')).toEqual({
      contasFixas: 7001,
      cartao: 0,
      outros: 7001,
    })
    expect(AcompanhamentoEntity.origem(doMes(lancamentos), 'outra')).toEqual({
      contasFixas: 3000,
      cartao: 0,
      outros: 3000,
    })
  })

  it('soma só as parcelas', () => {
    expect(AcompanhamentoEntity.totalDasParcelas(doMes(lancamentos), 'dono')).toBe(7001)
  })

  it('completa com zero a categoria que só existe em um dos meses', () => {
    const categorias = AcompanhamentoEntity.categorias(
      doMes([item()]),
      doMes([item({ categoria: 'Moradia' })]),
      'outra',
    )
    expect(categorias).toEqual([
      { categoria: 'Compras', atual: 3000, anterior: 0 },
      { categoria: 'Moradia', atual: 0, anterior: 3000 },
    ])
  })
})
