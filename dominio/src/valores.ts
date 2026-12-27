/** 100% em pontos base (70% = 7000). */
export const CEM_POR_CENTO = 10000

export function exigirCentavos(valor: number): void {
  if (!Number.isSafeInteger(valor)) throw new Error('O valor deve ser um inteiro em centavos')
}

export function exigirNaoNegativo(valor: number): void {
  exigirCentavos(valor)
  if (valor < 0) throw new Error('O valor não pode ser negativo')
}

export function exigirPessoa(pessoa: unknown): void {
  if (pessoa !== 'dono' && pessoa !== 'outra') throw new Error('Pessoa inválida')
}

export function exigirPercentual(pontosBase: number): void {
  if (!Number.isInteger(pontosBase) || pontosBase < 0 || pontosBase > CEM_POR_CENTO) {
    throw new Error('O percentual deve ser um inteiro entre 0 e 10000 pontos base')
  }
}

export function somar(valores: number[]): number {
  return valores.reduce((total, valor) => {
    const soma = total + valor
    exigirCentavos(soma)
    return soma
  }, 0)
}

/**
 * valor * numerador / denominador, arredondado ao inteiro mais próximo.
 * O meio sobe em valor absoluto. A conta é toda em BigInt, sem ponto flutuante.
 * O numerador e o denominador não podem ser negativos.
 */
export function arredondarFracao(valor: number, numerador: number, denominador: number): number {
  const absoluto = BigInt(Math.abs(valor))
  const d = BigInt(denominador)
  const quociente = Number((2n * absoluto * BigInt(numerador) + d) / (2n * d))
  return valor < 0 && quociente !== 0 ? -quociente : quociente
}
