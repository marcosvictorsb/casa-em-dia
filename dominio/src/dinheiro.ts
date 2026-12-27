const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Formata um valor em centavos inteiros como moeda brasileira. */
export function formatarCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) throw new Error('O valor deve ser um inteiro em centavos')
  return formato.format(centavos === 0 ? 0 : centavos / 100)
}
