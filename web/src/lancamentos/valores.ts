import { formatarCentavos } from '@financeiro/dominio'

/** Maior valor que a API aceita. */
const MAXIMO = 2_147_483_647

// Ponto só separa milhar; vírgula separa os centavos
const REAIS = /^(-)?(?:R\$)?([1-9]\d{0,2}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/

/** "1.234,5" -> 123450. Só com inteiros. Devolve nulo se o texto não for um valor. */
export function lerReais(texto: string): number | null {
  const partes = REAIS.exec(texto.replace(/\s/g, ''))
  if (!partes) return null
  const [, sinal, inteiros = '', fracao = ''] = partes
  const centavos = Number(inteiros.replaceAll('.', '')) * 100 + Number(fracao.padEnd(2, '0'))
  if (centavos > MAXIMO) return null
  return sinal && centavos !== 0 ? -centavos : centavos
}

/** 123450 -> "1.234,50", para preencher um campo. */
export const paraCampo = (centavos: number) => formatarCentavos(centavos).replace(/R\$\s*/, '')
