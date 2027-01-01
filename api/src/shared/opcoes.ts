import type { FormaPagamento } from '../gerado/prisma/client'

/** Lista fixa, igual para as duas pessoas. */
export const CATEGORIAS = [
  'Moradia',
  'Contas',
  'Supermercado',
  'Restaurantes',
  'Transporte',
  'Saúde',
  'Compras',
  'Serviços',
  'Outros',
] as const

/** Nome usado na API -> valor guardado no banco. */
export const FORMAS_PAGAMENTO = {
  cartao: 'CARTAO',
  pix: 'PIX',
  debito: 'DEBITO',
  dinheiro: 'DINHEIRO',
  descontoEmFolha: 'DESCONTO_EM_FOLHA',
} as const satisfies Record<string, FormaPagamento>

export type NomeDaForma = keyof typeof FORMAS_PAGAMENTO

export const NOMES_DAS_FORMAS = Object.keys(FORMAS_PAGAMENTO) as NomeDaForma[]

export function nomeDaForma(forma: FormaPagamento): NomeDaForma {
  return NOMES_DAS_FORMAS.find((nome) => FORMAS_PAGAMENTO[nome] === forma)!
}
