// Exemplo fictício do docs/PLANEJAMENTO.md: Alex passa R$ 285,00 para Rafa
import type { ItemDoAcerto, Lancamento, ResumoDoMes } from '../lancamentos/tipos'
import { json, usuario } from './montar'

export const rafa = usuario
export const alex = { nome: 'Alex', email: 'alex@exemplo.com', pessoa: 'outra' }

const item = (
  id: number,
  descricao: string,
  valor: number,
  parteOutra: number,
  extra: Partial<ItemDoAcerto> = {},
): ItemDoAcerto => ({
  id,
  data: '2026-12-10',
  descricao,
  categoria: 'Contas',
  contaFixa: true,
  valor,
  pagoPor: 'dono',
  divisao: { tipo: 'proporcional' },
  parteDono: valor - parteOutra,
  parteOutra,
  previsto: false,
  ...extra,
})

const itens = [
  item(1, 'Aluguel', 100000, 30000),
  item(2, 'Outras contas', 45000, 13500),
  item(3, 'Compras no cartão', 20000, 20000, { contaFixa: false, divisao: { tipo: 'soOutra' } }),
  item(4, 'Plano de saúde', 50000, 15000, { pagoPor: 'outra' }),
]

export const lancamentos: Lancamento[] = itens.map((i) => ({
  id: i.id,
  data: i.data,
  mes: '2026-12',
  descricao: i.descricao,
  categoria: i.categoria,
  formaPagamento: 'pix',
  valor: i.valor,
  pagoPor: i.pagoPor,
  divisao: i.divisao,
  contaFixa: i.contaFixa,
  previsto: i.previsto,
  parcela: null,
  podeEditar: true,
  podeVirarContaFixa: false,
}))

export function resumo(extra: Partial<ResumoDoMes> = {}): ResumoDoMes {
  return {
    mes: '2026-12',
    previsao: false,
    eu: 'dono',
    percentualDono: 7000,
    minhaParte: 136500,
    salario: 400000,
    salarioDeMes: null,
    reservas: [{ id: 1, mes: '2026-12', descricao: 'Viagem', valorCentavos: 30000 }],
    totalReservas: 30000,
    sobra: 233500,
    acerto: {
      de: 'outra',
      para: 'dono',
      valor: 28500,
      parteOutraNoQueDonoPagou: 63500,
      parteDonoNoQueOutraPagou: 35000,
      itens,
    },
    pagamentos: [],
    saldo: { de: 'outra', para: 'dono', falta: 28500, quitado: false },
    podeMarcarComoPago: true,
    ...extra,
  }
}

export const base = (quem: typeof usuario = rafa, dados = resumo()) => ({
  'GET /api/eu': () => json(quem),
  'GET /api/pessoas': () =>
    json([
      { nome: 'Rafa', pessoa: 'dono' },
      { nome: 'Alex', pessoa: 'outra' },
    ]),
  'GET /api/resumo?mes=2026-12': () => json(dados),
  'GET /api/lancamentos?mes=2026-12': () =>
    json({ mes: '2026-12', percentualDono: 7000, previsao: false, lancamentos }),
})

/** Mês futuro: só o aluguel previsto, sem salário cadastrado. */
export function previsao(quem: typeof usuario = rafa) {
  const aluguel = { ...itens[0]!, id: 'previsto-1', data: '2027-01-05', previsto: true }
  const previsto: Lancamento = {
    ...lancamentos[0]!,
    id: aluguel.id,
    data: aluguel.data,
    mes: '2027-01',
    previsto: true,
    parcela: null,
    podeEditar: false,
  }
  const acerto = { ...resumo().acerto, valor: 30000, itens: [aluguel] }
  return {
    ...base(quem),
    'GET /api/resumo?mes=2027-01': () =>
      json(
        resumo({
          mes: '2027-01',
          previsao: true,
          eu: quem.pessoa === 'dono' ? 'dono' : 'outra',
          salario: null,
          sobra: null,
          acerto,
          saldo: { de: 'outra', para: 'dono', falta: 30000, quitado: false },
          podeMarcarComoPago: false,
        }),
      ),
    'GET /api/lancamentos?mes=2027-01': () =>
      json({ mes: '2027-01', percentualDono: 7000, previsao: true, lancamentos: [previsto] }),
  }
}

/** Texto da tela com os espaços (inclusive o do "R$") normalizados. */
export const limpo = (texto: string) => texto.replace(/\s+/g, ' ')
