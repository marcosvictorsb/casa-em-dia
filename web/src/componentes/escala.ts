/** Extremos das barras de um gráfico. O zero entra sempre, para a base ser a mesma. */
export const escalaDe = (valores: number[]) => ({
  minimo: Math.min(0, ...valores),
  maximo: Math.max(0, ...valores),
})
