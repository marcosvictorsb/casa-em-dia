/** Junta espaços repetidos (inclusive não separáveis) e apara as pontas. */
export function normalizarDescricao(descricao: string): string {
  return descricao.replace(/\s+/g, ' ').trim()
}

/** Forma de comparação da loja: sem diferença de espaços, maiúsculas ou acentos. */
export function chaveDaLoja(descricao: string): string {
  return normalizarDescricao(descricao)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
}
